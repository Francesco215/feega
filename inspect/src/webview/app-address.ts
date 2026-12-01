const prefixOf = (app: string) => new URL(app).pathname.replace(/\/$/, '');

export const pageUrlOf = (route: string, app: string): string => new URL(prefixOf(app) + route, app).toString();

export function routeOf(path: string, app: string): string {
  const prefix = prefixOf(app);
  if (!prefix || (path !== prefix && !path.startsWith(`${prefix}/`))) {
    return path;
  }

  return path.slice(prefix.length) || '/';
}
