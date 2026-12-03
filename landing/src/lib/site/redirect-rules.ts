import vercel from '../../../vercel.json';

type Redirect = { source: string; destination: string; statusCode: number; has?: unknown };

const rules = (vercel.redirects as Redirect[]).filter((r) => !r.has);

const pattern = (source: string) =>
  new RegExp(
    '^' +
      source
        .replace(/:(\w+)\*/g, '(?<$1>.*)')
        .replace(/:(\w+)\(([^)]+)\)/g, '(?<$1>$2)')
        .replace(/:(\w+)(?!\()/g, '(?<$1>[^/]+)') +
      '$'
  );

export function redirect(path: string): { to: string; status: number } | undefined {
  for (const rule of rules) {
    const hit = pattern(rule.source).exec(path);
    if (!hit) {
      continue;
    }

    const to = rule.destination.replace(/:(\w+)/g, (_, name) => hit.groups?.[name] ?? '');
    return { to, status: rule.statusCode };
  }
}
