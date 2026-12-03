import { localMatch, type LocalRecent } from './home-projects';

export enum OpenStep {
  Focus = 'focus',
  Add = 'add',
  OpenDir = 'open-dir',
  AskClone = 'ask-clone',
}

type OpenTab = { id: string; dir: string };

export type OpenPlan = { step: OpenStep.Focus; id: string } | { step: OpenStep.Add };
export type RequestPlan = { step: OpenStep.OpenDir; dir: string } | { step: OpenStep.AskClone };

export function openStep(tabs: OpenTab[], dir: string): OpenPlan {
  const existing = tabs.find((tab) => tab.dir === dir);

  return existing ? { step: OpenStep.Focus, id: existing.id } : { step: OpenStep.Add };
}

export function requestStep(recents: LocalRecent[], repo: string): RequestPlan {
  const local = localMatch(recents, repo);

  return local ? { step: OpenStep.OpenDir, dir: local.dir } : { step: OpenStep.AskClone };
}
