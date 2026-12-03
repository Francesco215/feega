import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import '$lib/i18n';
import RepoPicker from './RepoPicker.svelte';
import { SignIn } from '../client/account';

const REPOS = [
  { name: 'acme/docs', private: false, branch: 'trunk' },
  { name: 'acme/site', private: true, branch: 'main', updated: '2026-12-01T10:00:00Z' }
];

const noop = () => undefined;

function picker(props: Record<string, unknown>) {
  return render(RepoPicker, { props: { account: { signIn: SignIn.SignedIn, login: 'ada' }, repos: REPOS, installUrl: '', needsInstall: false, onchoose: noop, ...props } as never }).body;
}

describe('the repo picker', () => {
  it('is titled open repo under the Feega Cloud kicker, like every /app page', () => {
    const body = picker({});

    expect(body).toMatch(/<h1[^>]*>open repo<\/h1>/);
    expect(body).toContain('feega cloud');
  });

  it('offers to connect GitHub in a card, without a separate login page, when it is not connected', () => {
    const body = picker({ account: { signIn: SignIn.SignedOut }, repos: null });

    expect(body).toContain('data-testid="connect-github"');
    expect(body).toMatch(/<a[^>]*class="fd-pill primary"[^>]*href="\/api\/cloud\/github\?next=%2Fapp%2Fp%2Fnew"[^>]*data-sveltekit-reload/);
    expect(body).toMatch(/>connect github</i);
    expect(body).not.toContain('design in your codebase');
    expect(body).not.toMatch(/continue without/i);
    expect(body).not.toContain('data-testid="repo-row"');
  });

  it('still opens a public repo by URL when GitHub is not connected', () => {
    expect(picker({ account: { signIn: SignIn.SignedOut }, repos: null })).toContain('data-testid="public-repo"');
  });

  it('says GitHub is not set up on the server and offers no connect link', () => {
    const body = picker({ account: { signIn: SignIn.Unavailable }, repos: null });

    expect(body).not.toContain('data-testid="connect-github"');
    expect(body).toContain('data-testid="github-unavailable"');
    expect(body).toContain('data-testid="public-repo"');
  });

  it('lists the repos, newest first, once GitHub is connected', () => {
    const body = picker({});

    expect(body).not.toContain('data-testid="connect-github"');
    expect(body.match(/data-testid="repo-row"/g)).toHaveLength(2);
    expect(body.indexOf('>site<')).toBeLessThan(body.indexOf('>docs<'));
    expect(body).toContain('private');
  });

  it('waits for the account before it shows either card', () => {
    const body = picker({ account: null, repos: null });

    expect(body).not.toContain('data-testid="connect-github"');
    expect(body).not.toContain('data-testid="repo-row"');
  });

  it('asks for access to the repos when the grant has none', () => {
    const body = picker({ repos: [], needsInstall: true, installUrl: 'https://github.com/apps/feega/installations/new' });

    expect(body).toContain('data-testid="give-access"');
    expect(body).toContain('href="https://github.com/apps/feega/installations/new"');
  });
});
