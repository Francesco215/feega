export type LastSession = { openDirs: string[]; activeDir: string | null };

export type ReopenPlan = { dirs: string[]; active: string | null };

export function reopenPlan(session: LastSession, exists: (dir: string) => boolean): ReopenPlan {
  const dirs = session.openDirs.filter(exists);
  const active = session.activeDir !== null && dirs.includes(session.activeDir) ? session.activeDir : (dirs[0] ?? null);
  return { dirs, active };
}
