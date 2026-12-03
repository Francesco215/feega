import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import '$lib/i18n';
import CloudApp from './CloudApp.svelte';
import { CloudAccess } from './access';

const page = (access = CloudAccess.Open) => render(CloudApp, { props: { access, editors: 1, teamBanner: null } as never }).body;

describe('the Cloud page inside /app', () => {
  it('opens on the repo picker, not on a landing screen', () => {
    expect(page()).toMatch(/<h1[^>]*>open repo<\/h1>/);
  });

  it('has no hero, no sign in with GitHub and no continue without GitHub', () => {
    const body = page();

    expect(body).not.toContain('design in your codebase');
    expect(body).not.toMatch(/sign in with github/i);
    expect(body).not.toMatch(/continue without github/i);
  });

  it('shows the seats gate in the same page chrome', () => {
    expect(page(CloudAccess.SeatsRequired)).toContain('data-testid="cloud-seats-required"');
  });
});
