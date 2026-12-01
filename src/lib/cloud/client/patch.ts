const CONTEXT = 3;

const Op = { Same: ' ', Removed: '-', Added: '+' } as const;

type OpKind = (typeof Op)[keyof typeof Op];
type Step = { op: OpKind; line: string; i: number; j: number };
type Files = Record<string, string>;

function opsOf(a: string[], b: string[]) {
  const lcs = Array.from({ length: a.length + 1 }, () => new Uint32Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      lcs[i][j] = a[i] === b[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
    }
  }

  const ops: Step[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      ops.push({ op: Op.Same, line: a[i], i: i++, j: j++ });
      continue;
    }
    if (i < a.length && (j === b.length || lcs[i + 1][j] >= lcs[i][j + 1])) {
      ops.push({ op: Op.Removed, line: a[i], i: i++, j });
      continue;
    }
    ops.push({ op: Op.Added, line: b[j], i, j: j++ });
  }

  return ops;
}

function hunksOf(ops: Step[]) {
  const changed = ops.map((o, k) => (o.op === Op.Same ? -1 : k)).filter((k) => k >= 0);
  const hunks: { start: number; end: number }[] = [];
  for (const k of changed) {
    const last = hunks.at(-1);
    if (last && k - last.end <= CONTEXT * 2) {
      last.end = k;
      continue;
    }
    hunks.push({ start: k, end: k });
  }

  return hunks.map(({ start, end }) => ops.slice(Math.max(0, start - CONTEXT), Math.min(ops.length, end + CONTEXT + 1)));
}

function hunkText(ops: Step[]) {
  const first = ops[0];
  const oldCount = ops.filter((o) => o.op !== Op.Added).length;
  const newCount = ops.filter((o) => o.op !== Op.Removed).length;
  const start = (index: number, count: number) => (count ? index + 1 : index);
  const header = `@@ -${start(first.i, oldCount)},${oldCount} +${start(first.j, newCount)},${newCount} @@`;

  return [header, ...ops.map((o) => o.op + o.line)].join('\n');
}

function fileDiff(path: string, before: string | undefined, after: string | undefined) {
  const a = before === undefined ? [] : before.split('\n');
  const b = after === undefined ? [] : after.split('\n');
  const from = before === undefined ? '/dev/null' : `a/${path}`;
  const to = after === undefined ? '/dev/null' : `b/${path}`;
  const hunks = hunksOf(opsOf(a, b)).map(hunkText);
  const mode = before === undefined ? ['new file mode 100644'] : after === undefined ? ['deleted file mode 100644'] : [];

  return [`diff --git a/${path} b/${path}`, ...mode, `--- ${from}`, `+++ ${to}`, ...hunks].join('\n');
}

const changedPaths = (before: Files, after: Files) => [...new Set([...Object.keys(before), ...Object.keys(after)])].sort().filter((path) => before[path] !== after[path]);

export const changesOf = (before: Files, after: Files) => Object.fromEntries(changedPaths(before, after).map((path) => [path, after[path] ?? null]));

export function patchOf(before: Files, after: Files) {
  const changed = changedPaths(before, after);

  return changed.map((path) => fileDiff(path, before[path], after[path])).join('\n') + (changed.length ? '\n' : '');
}
