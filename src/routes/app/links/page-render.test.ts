import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import '$lib/i18n';
import Page from './+page.svelte';

const LIVE = { id: 'aaaaaaaaaa', name: 'Landing', relation: 'opened', hostName: 'Grace', role: 'viewer', visibility: 'link', status: 'live', access: 'open', startedAt: '2026-12-03T10:00:00Z' };

function page(links: object[]) {
  return render(Page, { props: { data: { links }, form: null } as never }).body;
}

describe('the /app/links page', () => {
  it('has one lowercase title', () => {
    expect(page([])).toMatch(/<h1[^>]*>links<\/h1>/);
  });

  it('invites to share from the editor when there are no links', () => {
    expect(page([])).toContain('No links yet. Share from the editor with the Share button.');
  });

  it('offers Open only on a live link and Copy link only on a hosted live one', () => {
    const body = page([LIVE, { ...LIVE, id: 'bbbbbbbbbb', status: 'ended' }]);

    expect(body.match(/href="\/s\/aaaaaaaaaa"/g)).toHaveLength(1);
    expect(body).not.toContain('href="/s/bbbbbbbbbb"');
    expect(body).not.toContain('Copy link');
  });

  it('labels Open as the last snapshot when the host is offline, and keeps Copy link on a hosted one', () => {
    const body = page([{ ...LIVE, id: 'cccccccccc', relation: 'hosted', hostName: null, role: 'host', status: 'offline' }]);

    expect(body).toContain('Offline');
    expect(body).toContain('Open last snapshot');
    expect(body).toContain('Copy link');
  });
});
