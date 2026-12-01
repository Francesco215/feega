import { LinkMode, ToView, type ViewMessage } from '../messages';

export enum LinkState {
  Loading = 'loading',
  Ready = 'ready',
  Failed = 'failed'
}

type Answer = Extract<ViewMessage, { kind: ToView.ReviewLink }>;

export type LinkView = { state: LinkState.Loading } | { state: LinkState.Ready; url: string; mode: string; warning: string; push: string } | { state: LinkState.Failed; error: string };

const MODE_LABEL: Record<LinkMode, string> = { [LinkMode.Branch]: 'branch', [LinkMode.Live]: 'live room' };

export function linkViewOf(answer: Answer | null): LinkView {
  if (!answer) {
    return { state: LinkState.Loading };
  }
  if ('error' in answer) {
    return { state: LinkState.Failed, error: answer.error };
  }

  const { url, mode, warning = '', push = '' } = answer.link;
  return { state: LinkState.Ready, url, mode: MODE_LABEL[mode], warning, push };
}
