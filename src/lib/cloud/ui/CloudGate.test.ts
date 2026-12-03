import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import '$lib/i18n';
import CloudGate from './CloudGate.svelte';
import { CloudAccess } from '../access';

const gate = (access: CloudAccess, editors = 3) => render(CloudGate, { props: { access, editors, reload: '/app/p/new' } as never }).body;

describe('the Cloud gate', () => {
  it('asks the team to subscribe, in the app look', () => {
    const body = gate(CloudAccess.SeatsRequired);

    expect(body).toContain('data-testid="cloud-seats-required"');
    expect(body).toContain('feega cloud');
    expect(body).toContain('Your team has 3 editors');
  });

  it('asks for a full reload when the page is not isolated', () => {
    const body = gate(CloudAccess.Open);

    expect(body).toContain('data-testid="cloud-vm-phase"');
    expect(body).toContain('href="/app/p/new"');
  });
});
