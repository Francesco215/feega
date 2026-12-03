import { basename, dirname, join, resolve } from 'node:path';
import { scaffoldProject, type ScaffoldPorts } from '../../cli/lib/scaffold/scaffold';
import { STACKS, Stack } from '../../cli/lib/scaffold/stacks';
import { TEMPLATE_LABELS, Template } from '../../cli/lib/scaffold/templates';
import type { Catalog } from '../../packages/library/src/catalog';

export const NO_APP_MENU = 'No app found in this folder.\n  1. Open another folder\n  2. Make a new app here';

export enum NoAppAction {
  OpenFolder = 'open-folder',
  NewApp = 'new-app',
  Leave = 'leave'
}

const ACTIONS: Record<string, NoAppAction> = { '1': NoAppAction.OpenFolder, '2': NoAppAction.NewApp };

export const noAppAction = (answer: string): NoAppAction => ACTIONS[answer.trim()] ?? NoAppAction.Leave;

export function choiceAt<T extends string>(choices: T[], answer: string): T | null {
  const text = answer.trim();
  if (!text) {
    return choices[0];
  }

  return choices.find((choice, i) => text === choice || text === String(i + 1)) ?? null;
}

export type NoAppIo = {
  ask: (question: string) => Promise<string>;
  say: (line: string) => void;
  ports: ScaffoldPorts;
  catalog: () => Promise<Catalog>;
};

const listing = (labels: string[]) => labels.map((label, i) => `  ${i + 1}. ${label}`).join('\n');

async function askChoice<T extends string>(io: NoAppIo, title: string, choices: T[], label: (choice: T) => string): Promise<T | null> {
  io.say(`${title}\n${listing(choices.map(label))}`);
  const choice = choiceAt(choices, await io.ask(`${title} [1] `));
  if (!choice) {
    io.say('Not a choice.');
  }

  return choice;
}

const inFolder = (ports: ScaffoldPorts, cwd: string): ScaffoldPorts => ({
  occupied: () => ports.occupied(join(cwd, 'package.json')),
  write: (_, files) => ports.write(cwd, files),
  install: (_, onLine) => ports.install(cwd, onLine)
});

async function makeApp(io: NoAppIo, cwd: string): Promise<string | null> {
  const stack = await askChoice(io, 'Framework', Object.values(Stack), (s) => STACKS[s].label);
  if (!stack) {
    return null;
  }

  const template = await askChoice(io, 'Template', Object.values(Template), (t) => TEMPLATE_LABELS[t]);
  if (!template) {
    return null;
  }

  io.say('Setting up the app and installing dependencies…');
  const made = await scaffoldProject({ parent: dirname(cwd), name: basename(cwd), stack, template, catalog: await io.catalog() }, inFolder(io.ports, cwd), () => undefined);
  if (!made.ok) {
    io.say(made.reason);
    return null;
  }

  return cwd;
}

export async function resolveNoApp(io: NoAppIo, cwd: string): Promise<string | null> {
  io.say(NO_APP_MENU);
  const action = noAppAction(await io.ask('> '));
  if (action === NoAppAction.OpenFolder) {
    const path = (await io.ask('Folder path: ')).trim();
    return path ? resolve(cwd, path) : null;
  }

  return action === NoAppAction.NewApp ? makeApp(io, cwd) : null;
}
