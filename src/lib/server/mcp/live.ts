import { ToolRefusal, type Asker, type LivePort, type Place, type ProjectInfo, type Surface } from './ports';

export type LiveDeps = {
  places: (project: ProjectInfo) => Promise<Place[]>;
  askers: Record<Surface, Asker>;
};

const reasonOf = (failure: unknown): string => (failure instanceof ToolRefusal ? failure.message : 'the connection failed');

export function liveOf({ places, askers }: LiveDeps): LivePort {
  return {
    ask: async (project, caller, kind) => {
      const candidates = await places(project);
      const failures: string[] = [];

      for (const place of candidates) {
        try {
          return await askers[place.surface]({ project, caller, kind, place });
        } catch (failure) {
          failures.push(`${place.surface}: ${reasonOf(failure)}`);
        }
      }

      if (failures.length) {
        throw new ToolRefusal(`Feega could not get an answer. ${failures.join('. ')}.`);
      }

      return null;
    }
  };
}
