import { existsSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join, relative, sep } from 'node:path';
import { chosenApp, type AppChoice } from '../../inspect/src/host/app-root';
import { blockerAt, missingAt } from '../../inspect/src/host/diagnosis';
import { diskFolder, diskTree } from '../../inspect/src/host/disk-tree';
import { friendlyReason } from '../../inspect/src/host/first-run';
import { nodePlatform } from '../../inspect/src/host/node-platform';
import { terminalTip } from '../../inspect/src/host/skill-hint';
import { killOrphans } from '../../inspect/src/host/orphans';
import { inspectSession, memoOf } from '../../inspect/src/host/session';
import { Run, argsOf, opensBrowser, usageOf } from './args';
import { LATEST_TIMEOUT_MS, RELAUNCHED_ENV, launchLatest } from './relaunch';
import { npmLatest } from '../../inspect/src/host/whats-new';
import { editorServer } from '../../inspect/src/host/editor-server';
import { editorWiring, HostMode, hostModeOf } from './vm';
import { shareApiOf } from './sandbox-share';
import { SHARE_LIVE } from '../../packages/share-protocol/src/live';
import { serveMcp } from './mcp/run';
import { connect } from './connect/run';
import { printReviewLink } from './review-link';
import { printDeviceId } from './device-id-cli';
import { cloudUrlOf, execGit } from '../../inspect/src/host/review-link';
import { editorFor, editorRegistry } from '../../inspect/src/host/local-bridge/editors';
import { fileAccountStore } from '../../inspect/src/host/account';
import { shareHost } from '../../inspect/src/host/share/share-host';
import { cloudShare } from '../../inspect/src/host/share/share-port-factory';
import { cloudApiOf, relayUrlOf } from './cloud';
import { deviceDimsOf, nodeMachine } from '../../inspect/src/host/device-dims';
import { nodeDeviceId } from '../../inspect/src/host/device-id';
import { Device, terminalEditor, UsageKind, fileInstallStore, installOf, nodeUsageEnabled, usageSession } from '../../inspect/src/host/usage';
import { StartCause, stopSpawned } from '../../inspect/src/host/dev-server';
import { settingsWith } from '../../inspect/src/settings';
import { pluginsRoot } from '../../packages/plugin-store/src/registry';
import { runPlugin, terminalIo } from './plugin-cli';
import { MIN_NODE_MAJOR, nodeSupported } from './node-version';
import { commandOf, fileInstallStore as fileCommandStore, offerGlobal, onPath } from './global-command';
import { askLine, installGlobal, interactive, openUrl, runChild } from './terminal';
import { runSignIn } from './sign-in-cli';
import { resolveNoApp, type Opened } from './no-app';
import { Terminal, askApp as askAppIn, askScript as askScriptIn } from './prompts';
import { catalogAt, nodePorts } from '../../cli/lib/scaffold/node-ports';

declare const FEEGA_VERSION: string;

async function trackNoProject() {
  const usage = usageSession({
    identity: () => ({ ...installOf(fileInstallStore()), version: FEEGA_VERSION, editor: terminalEditor(process.env), os: process.platform, arch: process.arch, device: Device.Cli, deviceId: nodeDeviceId() }),
    device: () => deviceDimsOf(nodeMachine(), null),
    enabled: () => nodeUsageEnabled(process.env, settingsWith(() => undefined))
  });
  usage.begin();
  usage.track(UsageKind.NoProject, { error_class: StartCause.NoPackage });
  await usage.end();
}

async function noProject(dir: string): Promise<string | null> {
  await trackNoProject();
  const reason = await missingAt(diskFolder(dir));
  if (!interactive()) {
    say(`feega: ${reason}`);
    return null;
  }

  return resolveNoApp({ ask: askLine, say, ports: nodePorts(), catalog: () => catalogAt(__dirname), open: openable }, dir, reason);
}

const relativeLabel = (root: string, dir: string) => `./${relative(dir, root).split(sep).join('/')}`;

enum Outcome {
  Root = 'root',
  Blocked = 'blocked',
  Several = 'several',
  Nothing = 'nothing'
}

type Look = { outcome: Outcome.Root; root: string } | { outcome: Outcome.Blocked; reason: string } | { outcome: Outcome.Several | Outcome.Nothing };

async function look(dir: string): Promise<Look> {
  if (!existsSync(dir)) {
    return { outcome: Outcome.Blocked, reason: `${dir} does not exist` };
  }

  let several = false;
  const found = await chosenApp(dir, dir, diskTree, async (apps) => ((several = true), askApp(apps)));
  if (!found) {
    return { outcome: several ? Outcome.Several : Outcome.Nothing };
  }

  const blocked = await blockerAt(diskFolder(found));

  return blocked ? { outcome: Outcome.Blocked, reason: blocked } : { outcome: Outcome.Root, root: found };
}

async function openable(dir: string): Promise<Opened> {
  const seen = await look(dir);
  if (seen.outcome === Outcome.Root) {
    return { root: seen.root };
  }
  if (seen.outcome === Outcome.Blocked) {
    return { reason: seen.reason };
  }

  return { reason: seen.outcome === Outcome.Several ? 'No app chosen.' : await missingAt(diskFolder(dir)) };
}

async function appRoot(dir: string): Promise<string | null> {
  const seen = await look(dir);
  if (seen.outcome === Outcome.Blocked) {
    say(`feega: ${seen.reason}`);
  }
  if (seen.outcome === Outcome.Nothing) {
    return noProject(dir);
  }
  if (seen.outcome !== Outcome.Root) {
    return null;
  }

  if (seen.root !== dir) {
    say(`feega: Using ${relativeLabel(seen.root, dir)}`);
  }

  return seen.root;
}

const KEEP_RUNNING = -1;
const STOP_ON_STDIN_END = 'FEEGA_STOP_ON_STDIN_END';

const say = (line: string) => console.log(line);

const prompts = () => ({ terminal: process.stdin.isTTY ? Terminal.Tty : Terminal.None, say, ask: askLine });

const askApp = (apps: AppChoice[]) => askAppIn(prompts(), apps);

const askScript = (scripts: string[], app: string) => askScriptIn(prompts(), scripts, app);

async function sessionAt(cwd: string): Promise<Record<string, unknown> | null> {
  const editor = editorFor(editorRegistry().list(), { cwd });
  if (!editor) {
    return null;
  }

  const reply = await fetch(`http://127.0.0.1:${editor.port}/session`, { headers: { authorization: `Bearer ${editor.token}` } }).catch(() => null);
  return reply?.ok ? ((await reply.json()) as Record<string, unknown>) : null;
}

const relaunchReadyFile = join(tmpdir(), `feega-relaunch-${process.pid}`);

const updated = (): Promise<number | null> =>
  launchLatest({
    context: { current: FEEGA_VERSION, env: process.env, argv: process.argv.slice(2), script: __filename },
    fetchLatest: npmLatest(fetch, LATEST_TIMEOUT_MS),
    spawn: runChild,
    readyFile: relaunchReadyFile,
    isReady: () => existsSync(relaunchReadyFile),
    say: (line) => console.error(line)
  });

async function main(): Promise<number> {
  if (!nodeSupported(process.versions.node)) {
    say(`feega: Node ${MIN_NODE_MAJOR}+ is required (found ${process.versions.node})`);
    return 1;
  }
  if (process.env[RELAUNCHED_ENV]) {
    writeFileSync(process.env[RELAUNCHED_ENV], '');
  }
  const relaunched = await updated();
  rmSync(relaunchReadyFile, { force: true });
  if (relaunched !== null) {
    return relaunched;
  }
  const args = argsOf(process.argv.slice(2), process.cwd());
  const commandStore = fileCommandStore();
  const command = commandOf(commandStore.read(), onPath(process.env.PATH));
  const offerCommand = () => offerGlobal({ interactive: interactive(), store: commandStore, ask: askLine, install: installGlobal, say });
  if (args.run === Run.Help) {
    say(usageOf(command));
    return 0;
  }
  if (args.run === Run.Version) {
    say(FEEGA_VERSION);
    return 0;
  }
  if (args.run === Run.DeviceId) {
    return printDeviceId({ deviceId: nodeDeviceId, say });
  }
  if (args.run === Run.Mcp) {
    await serveMcp({ cli: __filename, version: FEEGA_VERSION, cwd: process.cwd(), env: process.env, share: shareHost({ api: cloudApiOf(process.env, fileAccountStore()), relayUrl: relayUrlOf(process.env), send: fetch }) });
    return KEEP_RUNNING;
  }
  if (args.run === Run.Connect) {
    return (await connect(args.code, args.dir, process.env, say)) ? KEEP_RUNNING : 1;
  }
  if (args.run === Run.ReviewLink) {
    return printReviewLink({ mode: args.mode, cwd: args.dir, base: cloudUrlOf(process.env), git: execGit, session: () => sessionAt(args.dir), say });
  }
  if (args.run === Run.Plugin) {
    return runPlugin(terminalIo(pluginsRoot(), say), args.action, args.value);
  }
  if (args.run === Run.Error) {
    say(`feega: ${args.reason}\n\n${usageOf(command)}`);
    return 1;
  }
  if (args.run === Run.SignIn) {
    await offerCommand();
    const abort = new AbortController();
    process.once('SIGINT', () => abort.abort());
    return runSignIn({ say, openBrowser: openUrl, store: fileAccountStore(), signal: abort.signal, mode: args.mode, appUrl: process.env.FEEGA_APP_URL });
  }
  await offerCommand();

  const root = args.url ? args.dir : await appRoot(args.dir);
  if (!root) {
    return 1;
  }

  const hostMode = hostModeOf(process.env);
  const wiring = editorWiring(hostMode);
  const editor = await editorServer(join(__dirname, 'webview'), args.port, wiring.origin);
  const transport = wiring.transport(editor.transport);
  const account = fileAccountStore();
  const accountApi = cloudApiOf(process.env, account);
  const ports = cloudShare({ api: shareApiOf(hostMode.mode === HostMode.Sandbox ? hostMode.share : null, accountApi), relayUrl: relayUrlOf(process.env), webUrl: process.env.FEEGA_WEB_URL, send: fetch, editorUrl: async () => editor.url });
  const host = wiring.platform(nodePlatform({ root, launcher: join(__dirname, 'launcher'), version: FEEGA_VERSION, transport, print: say, account, share: ports.share, cloud: ports.cloud, projects: accountApi, teams: accountApi, plugins: { root: pluginsRoot(), dev: () => args.devPlugins ?? [] } }));
  const platform = { ...host, chooseApp: (apps: string[]) => askApp(apps.map((app) => ({ label: app || '.', app }))), chooseScript: askScript };
  await killOrphans(memoOf(platform));
  const session = inspectSession(platform, root);

  const stop = async () => {
    await session.stop();
    await editor.close();
    process.exit(0);
  };
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
  process.once('SIGHUP', stop);
  process.once('exit', stopSpawned);
  if (process.env[STOP_ON_STDIN_END]) {
    process.stdin.once('end', stop).resume();
  }

  say(`feega: editing ${root}`);
  say(args.url ? `feega: attaching to ${args.url}` : 'feega: starting its dev server…');
  const started = await (args.url ? session.attachUrl(args.url) : session.start());
  if ('refused' in started && started.attachRefused) {
    await session.stop();
    await editor.close();
    return 1;
  }
  if ('refused' in started) {
    say(`feega: ${friendlyReason(started)}`);
  } else {
    say(started.attached ? `feega: attached to a dev server Feega did not start (${started.command}); app on ${started.url}` : `feega: started the dev server (${started.command}); app on ${started.url}`);
    say(`feega: preview of ${started.upstream} on ${started.url}`);
  }
  say(`feega: editor ready  (Ctrl+C to stop)`);
  const tip = await terminalTip({ platform, roots: [root, args.dir], interactive: Boolean(process.stdout.isTTY) && !process.env.CI });
  if (tip) {
    say(tip);
  }
  if (hostMode.mode === HostMode.Sandbox) {
    const shared = await session.share(basename(root));
    say(shared.live ? SHARE_LIVE : `feega: share failed: ${shared.reason}`);
  }
  say(`\nOpen Feega → ${editor.url}`);
  if (opensBrowser(args.browser, interactive())) {
    await platform.openExternal(editor.url);
  }
  return KEEP_RUNNING;
}

main().then(
  (code) => code !== KEEP_RUNNING && process.exit(code),
  (error: Error) => {
    say(`feega: ${error.message}`);
    process.exit(1);
  }
);
