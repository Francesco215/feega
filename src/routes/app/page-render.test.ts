import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import '$lib/i18n';
import Page from './+page.svelte';

function page(name: string | null) {
  return render(Page, { props: { data: { name, links: [] }, form: null } as never }).body;
}

describe('the /app dashboard: minimal page', () => {
  it('greets the user by first name under one lowercase title', () => {
    expect(page('Ada Lovelace')).toMatch(/<h1[^>]*>hi, Ada!<\/h1>/);
  });

  it('greets without a name when none is known', () => {
    expect(page(null)).toMatch(/<h1[^>]*>hi!<\/h1>/);
  });

  it('presents Feega Cloud as links, comments and teams, linking Team, the extension and GitHub but never the browser runtime', () => {
    const body = page('Ada');

    expect(body).toContain('Feega Cloud is live. Share your app with a link, comment together and work as a team.');
    expect(body).not.toContain('/app/cloud');
    expect(body).toContain('href="/app/team"');
    expect(body).toContain('href="https://marketplace.visualstudio.com/items?itemName=andreabuttarelli.feega"');
    expect(body).toContain('Get the extension');
    expect(body).toContain('href="https://github.com/andreabuttarelli/feega"');
    expect(body).toContain('Star on GitHub');
  });

  it('invites to share from the editor when there are no links', () => {
    expect(page('Ada')).toContain('No links yet. Share from the editor with the Share button.');
  });

  it('offers Open only on a live link and Copy link only on a hosted live one', () => {
    const live = { id: 'aaaaaaaaaa', name: 'Landing', relation: 'opened', hostName: 'Grace', role: 'viewer', visibility: 'link', status: 'live', access: 'open', startedAt: '2026-12-03T10:00:00Z' };
    const ended = { ...live, id: 'bbbbbbbbbb', status: 'ended' };
    const body = render(Page, { props: { data: { name: 'Ada', links: [live, ended] }, form: null } as never }).body;

    expect(body.match(/href="\/s\/aaaaaaaaaa"/g)).toHaveLength(1);
    expect(body).not.toContain('href="/s/bbbbbbbbbb"');
    expect(body).not.toContain('Copy link');
  });

  it('labels Open as the last snapshot when the host is offline, and keeps Copy link on a hosted one', () => {
    const offline = { id: 'cccccccccc', name: 'Landing', relation: 'hosted', hostName: null, role: 'host', visibility: 'link', status: 'offline', access: 'open', startedAt: '2026-12-03T10:00:00Z' };
    const body = render(Page, { props: { data: { name: 'Ada', links: [offline] }, form: null } as never }).body;

    expect(body).toContain('Offline');
    expect(body).toContain('Open last snapshot');
    expect(body).toContain('Copy link');
  });

  it('lists no projects and offers no create action', () => {
    const body = page('Ada');

    expect(body).not.toContain('home-recents');
    expect(body).not.toContain('new-canvas');
    expect(body).not.toContain('<form');
  });
});
