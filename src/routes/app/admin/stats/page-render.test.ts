import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import '$lib/i18n';
import Page from './+page.svelte';

const EMPTY = {
  active: null,
  engagement: null,
  bySurface: null,
  weekly: null,
  surfaces: null,
  funnel: null,
  onboarding: null,
  retention: null,
  diffs: null,
  editDims: null,
  features: null,
  agents: null,
  errors: null,
  frameworks: null,
  signups: null
};

const DATA = {
  ...EMPTY,
  active: {
    day: [
      { period: '2026-12-02', installs: 4, signed_in: 1, anonymous: 3 },
      { period: '2026-12-03', installs: 9, signed_in: 5, anonymous: 4 }
    ],
    week: [{ period: '2026-11-30', installs: 21, signed_in: 8, anonymous: 13 }]
  },
  signups: [{ week: '2026-11-30', total: 6, confirmed: 5 }]
};

function page(data: object) {
  return render(Page, { props: { data } as never }).body;
}

describe('the /app/admin/stats page', () => {
  it('uses the app title and shows the latest numbers as tiles', () => {
    const body = page(DATA);

    expect(body).toMatch(/<h1[^>]*>stats<\/h1>/);
    expect(body).toMatch(/class="value[^"]*"[^>]*>9<\/span><span class="label[^>]*>Active, latest day/);
    expect(body).toMatch(/class="value[^"]*"[^>]*>21<\/span>/);
    expect(body).toMatch(/class="value[^"]*"[^>]*>6<\/span>/);
  });

  it('renders a table row per period', () => {
    expect(page(DATA)).toMatch(/<td[^>]*>2026-12-03<\/td><td[^>]*>9<\/td><td[^>]*>5<\/td><td[^>]*>4<\/td>/);
  });

  it('says so when a table could not load, and shows no tiles', () => {
    const body = page(EMPTY);

    expect(body).toContain("Couldn't load this table.");
    expect(body).not.toContain('class="tiles"');
  });
});
