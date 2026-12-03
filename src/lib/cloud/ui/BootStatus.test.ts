import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import '$lib/i18n';
import BootStatus from './BootStatus.svelte';

const base = { repo: 'acme/site', phase: 'installing dependencies', failure: '', exit: null, refused: null, crash: null, onretry: () => undefined, log: () => '' };

const status = (props: Record<string, unknown> = {}) => render(BootStatus, { props: { ...base, ...props } as never }).body;

describe('the boot status', () => {
  it('names the repo and the step in the Feega look', () => {
    const body = status();

    expect(body).toMatch(/<h1[^>]*>site<\/h1>/);
    expect(body).toContain('feega cloud');
    expect(body).toContain('installing dependencies');
  });

  it('says it could not start, with the cause and a way back', () => {
    const body = status({ phase: 'failed', failure: 'Error: npm install exited with 1' });

    expect(body).toMatch(/<h1[^>]*>could not start<\/h1>/);
    expect(body).toContain('npm install exited with 1');
    expect(body).toContain('href="/app"');
  });

  it('offers to give access when GitHub refused the repo', () => {
    const body = status({ phase: 'failed', refused: { error: 'no access to acme/site', installUrl: 'https://github.com/apps/feega/installations/new' } });

    expect(body).toContain('no access to acme/site');
    expect(body).toContain('href="https://github.com/apps/feega/installations/new"');
  });

  it('shows the output of a dev server that stopped', () => {
    const body = status({ phase: 'exited', exit: { code: 1, tail: 'EADDRINUSE' } });

    expect(body).toMatch(/<h1[^>]*>dev server stopped<\/h1>/);
    expect(body).toContain('EADDRINUSE');
    expect(body).toContain('exit 1');
  });

  it('explains an out of memory crash with the ways out, in the Feega look', () => {
    const body = status({ phase: 'crashed', crash: 'explain' });

    expect(body).toMatch(/<h1[^>]*>this browser ran out of memory<\/h1>/);
    expect(body).toMatch(/open on your computer/i);
    expect(body).toMatch(/share a live link/i);
    expect(body).toMatch(/try again/i);
    expect(body).toContain('href="/app"');
  });

  it('offers no retry after the final crash', () => {
    expect(status({ phase: 'crashed', crash: 'explain-final' })).not.toMatch(/try again/i);
  });
});
