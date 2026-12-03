import type { Catalog } from '../../../packages/library/src/catalog';
import { scaffoldProject, type ScaffoldPorts, type Scaffolded } from '../../../cli/lib/scaffold/scaffold';
import { Step } from '../../../cli/lib/scaffold/step';
import type { Stack } from '../../../cli/lib/scaffold/stacks';
import type { Template } from '../../../cli/lib/scaffold/templates';

export type NewProjectAsk = { parent: string; name: string; stack: Stack; template: Template };

export type ProjectProgress = { name: string; step: Step; line: string };

export function projectCreator(catalog: () => Promise<Catalog>, ports: ScaffoldPorts, progress: (state: ProjectProgress | null) => void) {
  return async (ask: NewProjectAsk): Promise<Scaffolded> => {
    let last: ProjectProgress = { name: ask.name, step: Step.Files, line: '' };
    const tell = (step: Step, line = '') => progress((last = { name: ask.name, step, line: line || last.line }));
    tell(Step.Files);
    try {
      return await scaffoldProject({ ...ask, catalog: await catalog() }, ports, tell);
    } catch (error) {
      return { ok: false, reason: (error as Error).message };
    }
  };
}
