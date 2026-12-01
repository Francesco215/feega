import { describe, expect, it } from 'vitest';
import { LinkMode, ToView } from '../messages';
import { LinkState, linkViewOf } from './review-link-view';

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
