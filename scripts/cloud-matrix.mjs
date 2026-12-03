import { execSync } from 'node:child_process';
import { appendFileSync, mkdirSync } from 'node:fs';
import http from 'node:http';
import { chromium, devices, webkit } from '@playwright/test';

const OUT = process.env.OUT ?? 'cloud-matrix-out';
const BASE = process.env.BASE ?? 'http://localhost:5177';
const PRIVATE = new Set((process.env.PRIVATE_REPOS ?? 'andreabuttarelli/traidue.com,andreabuttarelli/andreabuttarelli.com').split(','));
const TIMEOUT_MS = Number(process.env.T ?? 300000);
const APP_WAIT_MS = Number(process.env.APP_WAIT ?? 150000);
const EDITOR_PORT = '4000';
const RUNS = (process.env.RUNS ?? 'cold,warm').split(',');
const MIN_EDITOR_TEXT = 20;
const MIN_EDITOR_RULES = 10;
const MIN_APP_RULES = 5;
const MIN_STYLED_ELEMENTS = 2;
const BROWSER_MARGIN = '8px';
const LOG_TAIL = 2500;
const INJECT = process.env.INJECT ?? '';
const INJECTED_STATUS = 502;

const PROFILES = {
  chromium: async () => ({ browser: await chromium.launch(), options: {} }),
  webkit: async () => ({ browser: await webkit.launch(), options: {} }),
  'webkit-mobile': async () => ({ browser: await webkit.launch(), options: { ...devices['iPhone 14'] } })
};

const BOOTSTRAP = { user: { id: 'u', email: 'm@x.dev' }, shell: { profile: { name: 'M', email: 'm@x.dev', avatarUrl: null }, org: { id: 'o', name: 'M', slug: 'm', role: 'owner' }, workspaces: [{ id: 'o', name: 'M' }], creditBalance: 0, projects: [] }, flags: { termsNoticeVersion: null, name: 'M' } };

const token = () => execSync('gh auth token').toString().trim();

async function privateTarball(repo) {
  const response = await fetch(`https://api.github.com/repos/${repo}/tarball/HEAD`, { headers: { authorization: `Bearer ${token()}` } });
  return Buffer.from(await response.arrayBuffer());
}

const measureFrame = () => {
  const body = document.body;
  if (!body) {
    return { ok: false };
  }

  const computed = getComputedStyle(body);
  const rules = [...document.styleSheets].reduce((n, sheet) => {
    try {
      return n + sheet.cssRules.length;
    } catch {
      return n;
    }
  }, 0);
  const elements = [...body.querySelectorAll('*')].slice(0, 400);
  const styledEls = elements.filter((e) => {
    const c = getComputedStyle(e);
    return c.display !== 'inline' || c.backgroundColor !== 'rgba(0, 0, 0, 0)' || c.position !== 'static';
  }).length;

  return { ok: true, children: body.children.length, text: body.innerText.trim().length, margin: computed.margin, rules, styledEls, els: elements.length };
};

const framesOf = (page) => page.frames().filter((f) => /\/preview\/\d+\//.test(f.url()));
const portOf = (frame) => frame.url().match(/\/preview\/(\d+)\//)?.[1];

async function measure(page) {
  const editor = framesOf(page).find((f) => portOf(f) === EDITOR_PORT);
  const editorInfo = editor ? await editor.evaluate(measureFrame).catch(() => null) : null;
  let appInfo = null;
  for (const frame of framesOf(page).filter((f) => portOf(f) !== EDITOR_PORT)) {
    const info = await frame.evaluate(measureFrame).catch(() => null);
    if (info?.ok && (!appInfo || info.els > appInfo.els)) {
      appInfo = info;
    }
  }

  return { editorInfo, appInfo };
}

const editorOk = (i) => Boolean(i?.ok && i.children > 0 && i.text > MIN_EDITOR_TEXT && i.rules > MIN_EDITOR_RULES);
const appOk = (i) => Boolean(i?.ok && i.children > 0 && i.text > 0);
const appStyled = (i) => Boolean(i?.ok && i.rules > MIN_APP_RULES && i.styledEls > MIN_STYLED_ELEMENTS && (i.margin !== BROWSER_MARGIN || i.styledEls > 8));

const JSON_TYPE = 'application/json';
const TARBALL_TYPE = 'application/gzip';
const OK = 200;

function forward(upstream, req, res) {
  const headers = { ...req.headers, host: upstream.host };
  const request = http.request({ hostname: upstream.hostname, port: upstream.port, path: req.url, method: req.method, headers }, (answer) => {
    res.writeHead(answer.statusCode ?? OK, answer.headers);
    answer.pipe(res);
  });
  request.on('error', () => res.destroy());
  req.pipe(request);
}

async function proxyTo(base, repo) {
  const upstream = new URL(base);
  const tarball = PRIVATE.has(repo) ? await privateTarball(repo) : null;
  let injected = 0;
  const server = http.createServer((req, res) => {
    const { pathname, searchParams } = new URL(req.url, base);
    if (pathname === '/api/cloud/repo' && INJECT && (INJECT === 'always' || injected++ === 0)) {
      res.writeHead(INJECTED_STATUS, { 'content-type': 'text/plain' });
      res.end('injected repo failure');
      return;
    }
    if (pathname === '/api/v1/me/bootstrap') {
      res.writeHead(OK, { 'content-type': JSON_TYPE });
      res.end(JSON.stringify(BOOTSTRAP));
      return;
    }
    if (tarball && pathname === '/api/cloud/repo' && searchParams.get('repo') === repo) {
      res.writeHead(OK, { 'content-type': TARBALL_TYPE, 'x-feega-commit': '' });
      res.end(tarball);
      return;
    }
    forward(upstream, req, res);
  });
  await new Promise((resolve) => server.listen(0, resolve));

  return { server, origin: `http://localhost:${server.address().port}` };
}

async function waitSettled(page, t0) {
  const result = { editorAt: null, appAt: null, measured: { editorInfo: null, appInfo: null } };
  const deadline = Date.now() + APP_WAIT_MS;
  while (Date.now() < deadline) {
    result.measured = await measure(page);
    if (result.editorAt === null && editorOk(result.measured.editorInfo)) {
      result.editorAt = (Date.now() - t0) / 1000;
    }
    if (appOk(result.measured.appInfo) && editorOk(result.measured.editorInfo)) {
      result.appAt = (Date.now() - t0) / 1000;
      break;
    }
    await page.waitForTimeout(2000);
  }
  await page.waitForTimeout(3000);
  result.measured = await measure(page);

  return result;
}

async function openOnce(context, origin, repo, tag) {
  const page = await context.newPage();
  const errors = [];
  const failedRequests = [];
  const badResponses = [];
  page.on('pageerror', (e) => errors.push(String(e.message).slice(0, 300)));
  page.on('response', async (r) => {
    if (r.url().includes('/api/') && !r.ok()) {
      badResponses.push(`${r.status()} ${r.url().slice(0, 100)} ${(await r.text().catch(() => '')).slice(0, 160)}`);
    }
  });
  page.on('requestfailed', (r) => failedRequests.push(`${r.url().slice(0, 120)} ${r.failure()?.errorText}`));
  const t0 = Date.now();
  await page.goto(`${origin}/app/cloud/open?repo=${repo}`);
  const state = await page
    .waitForFunction(() => { const p = window.feegaCloud?.phase?.(); return p === 'ready' || p === 'failed' ? p : false; }, null, { timeout: TIMEOUT_MS, polling: 500 })
    .then((h) => h.jsonValue())
    .catch(() => 'timeout');
  const readyAt = (Date.now() - t0) / 1000;
  const settled = state === 'ready' ? await waitSettled(page, t0) : { editorAt: null, appAt: null, measured: { editorInfo: null, appInfo: null } };
  const info = await page
    .evaluate(() => ({ phase: window.feegaCloud?.phase?.(), log: [...document.querySelectorAll('*')].map((e) => e.shadowRoot?.getElementById('log')?.textContent).find((t) => t != null) ?? '' }))
    .catch((e) => ({ phase: null, log: String(e) }));
  await page.screenshot({ path: `${OUT}/${tag}.png` }).catch(() => undefined);
  await page.close();
  const { editorInfo, appInfo } = settled.measured;

  return { state, readyAt, editorAt: settled.editorAt, appAt: settled.appAt, editor: editorOk(editorInfo), app: appOk(appInfo), styled: appStyled(appInfo), log: info.log.slice(-LOG_TAIL), errors: errors.slice(0, 5), failedRequests: failedRequests.slice(0, 8), badResponses: badResponses.slice(0, 8) };
}

const [repo, profile] = process.argv.slice(2);
mkdirSync(OUT, { recursive: true });
const { server, origin } = await proxyTo(BASE, repo);
const { browser, options } = await PROFILES[profile]();
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...options });
const slug = `${repo.replace('/', '__')}__${profile}`;
const results = {};
for (const run of RUNS) {
  results[run] = await openOnce(context, origin, repo, `${slug}__${run}`);
  if (results[run].state !== 'ready' && run === RUNS[0]) {
    break;
  }
}
await browser.close();
server.closeAllConnections();
server.close();
appendFileSync(`${OUT}/results.jsonl`, `${JSON.stringify({ repo, profile, results })}\n`);
for (const [run, r] of Object.entries(results)) {
  console.log(profile, repo, run, r.state, `ready ${r.readyAt}s editor ${r.editor}@${r.editorAt} app ${r.app}@${r.appAt} styled ${r.styled}`);
  if (r.state !== 'ready') {
    console.log(r.log, r.errors, r.failedRequests, r.badResponses);
  }
}
