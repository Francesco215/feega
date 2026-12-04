import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import '$lib/i18n';
import BranchPicker from './BranchPicker.svelte';

const noop = () => undefined;

function picker(props: Record<string, unknown> = {}) {
  return render(BranchPicker, { props: { repo: { name: 'acme/site', branch: 'main' }, branches: ['main', 'dev'], selected: 'dev', onselect: noop, onback: noop, onopen: noop, ...props } as never }).body;
}

describe('the branch picker', () => {
  it('is titled after the repo with back and open pills', () => {
    const body = picker();

    expect(body).toMatch(/<h1[^>]*>site<\/h1>/);
    expect(body).toMatch(/>back</i);
    expect(body).toMatch(/>open repo</i);
  });

  it('marks the chosen branch and the default one', () => {
    const body = picker();

    expect(body.match(/data-testid="branch-row"/g)).toHaveLength(2);
    expect(body.match(/aria-pressed="true"/g)).toHaveLength(1);
    expect(body).toContain('default branch');
  });
});
