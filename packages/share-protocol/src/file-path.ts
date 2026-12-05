export type GuardedPath = { ok: true; path: string } | { ok: false; reason: string };

type Rule = { refuses: (raw: string, segments: string[]) => boolean; reason: string };

const SEPARATOR = '/';
const WINDOWS_DRIVE = /^[a-zA-Z]:/;
const SECRET_SEGMENT = /^\.env(\..*)?$/;
const GIT_SEGMENT = '.git';
const PARENT = '..';

const RULES: Rule[] = [
  { refuses: (raw) => raw.includes('\0'), reason: 'The path is not valid.' },
  { refuses: (_, segments) => segments.length === 0, reason: 'The path is empty.' },
  { refuses: (raw) => raw.startsWith(SEPARATOR) || WINDOWS_DRIVE.test(raw), reason: 'The path must be relative to the project root.' },
  { refuses: (_, segments) => segments.includes(PARENT), reason: 'The path leaves the project root.' },
  { refuses: (_, segments) => segments.some((segment) => SECRET_SEGMENT.test(segment)), reason: 'Environment files are off limits.' },
  { refuses: (_, segments) => segments.includes(GIT_SEGMENT), reason: 'Git internals are off limits.' }
];

export function guardedPath(value: unknown): GuardedPath {
  const raw = typeof value === 'string' ? value.trim().replace(/\\/g, SEPARATOR) : '';
  const segments = raw.split(SEPARATOR).filter((segment) => segment !== '' && segment !== '.');
  const broken = RULES.find((rule) => rule.refuses(raw, segments));

  return broken ? { ok: false, reason: broken.reason } : { ok: true, path: segments.join(SEPARATOR) };
}
