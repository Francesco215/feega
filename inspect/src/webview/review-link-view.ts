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

export enum PreviewAsk {
  Idle = 'idle',
  Asked = 'asked'
}

export enum PreviewState {
  Idle = 'idle',
  Building = 'building',
  Ready = 'ready',
  Failed = 'failed'
}

type PreviewAnswer = Extract<ViewMessage, { kind: ToView.ClientPreview }>;

export type PreviewView = { state: PreviewState.Idle } | { state: PreviewState.Building } | { state: PreviewState.Ready; id: string; url: string; until: string } | { state: PreviewState.Failed; error: string };

export function previewViewOf(answer: PreviewAnswer | null, ask: PreviewAsk): PreviewView {
  if (!answer) {
    return ask === PreviewAsk.Asked ? { state: PreviewState.Building } : { state: PreviewState.Idle };
  }
  if (answer.error) {
    return { state: PreviewState.Failed, error: answer.error };
  }
  if (!answer.preview) {
    return { state: PreviewState.Idle };
  }

  const { id, url, expiresAt } = answer.preview;
  return { state: PreviewState.Ready, id, url, until: new Date(expiresAt).toLocaleDateString() };
}
