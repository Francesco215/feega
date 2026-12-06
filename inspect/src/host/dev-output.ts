export enum Failure {
  MissingDeps = 'missing-deps',
  PortInUse = 'port-in-use',
  MissingModule = 'missing-module',
  Syntax = 'syntax'
}

export enum FailureAction {
  Install = 'install',
  Restart = 'restart',
  ShowLogs = 'show-logs'
}

type FailureRow = { pattern: RegExp; message: (line: string, text: string) => string; action: FailureAction };

const MODULE_NAME = /Cannot find (?:module|package) [\\'"]+([^\\'"]+)[\\'"]+/;
const PORT_IN_LINE = /:(\d{2,5})\b/;
const PORT_NEXT_STEP = 'Stop the process using it, or pick another port in your dev script, then run Feega again';

export function moduleOf(text: string): string | null {
  const name = text.match(MODULE_NAME)?.[1] ?? null;

  return name && !name.startsWith('.') && !name.startsWith('/') ? name : null;
}

const portMessage = (line: string, text: string) => `${PORT_IN_LINE.test(text) ? `Port ${text.match(PORT_IN_LINE)![1]} is` : 'The port is'} already in use. ${PORT_NEXT_STEP}`;

const moduleMessage = (_line: string, text: string) => {
  const name = moduleOf(text);

  return name ? `The module "${name}" is missing` : 'A dependency is missing';
};

export const FAILURES: Record<Failure, FailureRow> = {
  [Failure.MissingDeps]: { pattern: /command not found|is not recognized as an internal or external command|ENOENT.*spawn/, message: () => "Dependencies aren't installed", action: FailureAction.Install },
  [Failure.PortInUse]: { pattern: /EADDRINUSE|address already in use|Port \d+ is (already )?in use/i, message: portMessage, action: FailureAction.Restart },
  [Failure.MissingModule]: { pattern: /ERR_MODULE_NOT_FOUND|Cannot find (module|package)/, message: moduleMessage, action: FailureAction.Install },
  [Failure.Syntax]: { pattern: /SyntaxError/, message: () => 'The app has a syntax error', action: FailureAction.ShowLogs }
};

const ANSI = /\u001b\[[0-9;]*m/g;
const LOCAL_URL = /Local\b[:\s]+\s*(https?:\/\/[^\s]+)/;

export const plain = (text: string) => text.replace(ANSI, '');

export function localUrlOf(text: string): string | null {
  return plain(text).match(LOCAL_URL)?.[1] ?? null;
}

export type Failed = { failure: Failure; line: string; message: string; action: FailureAction };

export function failureOf(text: string): Failed | null {
  const clean = plain(text);
  for (const line of clean.split('\n')) {
    const found = (Object.entries(FAILURES) as [Failure, FailureRow][]).find(([, row]) => row.pattern.test(line));
    if (found) {
      return { failure: found[0], line: line.trim(), message: found[1].message(line, clean), action: found[1].action };
    }
  }
  return null;
}
