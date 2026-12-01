import { describe, expect, it } from 'vitest';
import { LinkMode, ToView } from '../messages';
import { LinkState, linkViewOf, PreviewAsk, PreviewState, previewViewOf } from './review-link-view';

describe('the review link popover', () => {
  it('waits for the host before showing a link', () => {
    expect(linkViewOf(null)).toEqual({ state: LinkState.Loading });
  });

  it('shows the link, the mode and the push to run first', () => {
    const link = { url: 'http://c/open?repo=a%2Fb&ref=x', mode: LinkMode.Branch, warning: 'The branch x is not on GitHub yet: run git push -u origin x', push: 'git push -u origin x' };

    expect(linkViewOf({ kind: ToView.ReviewLink, link })).toEqual({ state: LinkState.Ready, url: link.url, mode: 'branch', warning: link.warning, push: 'git push -u origin x' });
  });

  it('names a live room as live', () => {
    expect(linkViewOf({ kind: ToView.ReviewLink, link: { url: 'u', mode: LinkMode.Live } })).toEqual({ state: LinkState.Ready, url: 'u', mode: 'live room', warning: '', push: '' });
  });

  it('says why there is no link', () => {
    expect(linkViewOf({ kind: ToView.ReviewLink, error: 'origin is not a GitHub repository' })).toEqual({ state: LinkState.Failed, error: 'origin is not a GitHub repository' });
  });
});

describe('the client preview part of the popover', () => {
  it('is idle until asked, building once asked', () => {
    expect(previewViewOf(null, PreviewAsk.Idle)).toEqual({ state: PreviewState.Idle });
    expect(previewViewOf(null, PreviewAsk.Asked)).toEqual({ state: PreviewState.Building });
  });

  it('shows the link with its expiry day, or why it failed', () => {
    const preview = { id: 'p1', url: 'http://c/p/p1?t=1', expiresAt: Date.UTC(2026, 11, 8) };

    expect(previewViewOf({ kind: ToView.ClientPreview, preview }, PreviewAsk.Asked)).toEqual({ state: PreviewState.Ready, id: 'p1', url: preview.url, until: new Date(preview.expiresAt).toLocaleDateString() });
    expect(previewViewOf({ kind: ToView.ClientPreview, error: 'no build script' }, PreviewAsk.Asked)).toEqual({ state: PreviewState.Failed, error: 'no build script' });
  });

  it('is idle again once revoked', () => {
    expect(previewViewOf({ kind: ToView.ClientPreview }, PreviewAsk.Asked)).toEqual({ state: PreviewState.Idle });
  });
});
