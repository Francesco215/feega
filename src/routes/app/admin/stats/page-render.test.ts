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
  signups: null,
  insights: null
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

const INSIGHTS = {
  range: { preset: '7d', from: '2026-11-29', to: '2026-12-05' },
  countries: [
    { country: 'IT', installs: 8, share: 67 },
    { country: 'Unknown', installs: 4, share: 33 }
  ],
  activeNow: { count: 3, series: Array.from({ length: 30 }, (_, index) => (index === 29 ? 3 : 0)) },
  dailyRetention: Array.from({ length: 30 }, (_, index) => ({ day: index + 1, eligible: 10, retained: 3, rate: 30 })),
  weeklyCohorts: [{ week: '2026-11-23', installs: 5, cells: [{ week: 1, rate: 40 }, { week: 2, rate: 20 }, { week: 3, rate: null }, { week: 4, rate: null }] }]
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

  it('shows the range filter with the active preset marked', () => {
    const body = page({ ...DATA, insights: INSIGHTS });

    expect(body).toMatch(/href="\?range=30d"/);
    expect(body).toMatch(/aria-current="true"[^>]*>7 days/);
    expect(body).toContain('name="from"');
    expect(body).toContain('value="2026-11-29"');
  });

  it('draws a bar per country with its share', () => {
    const body = page({ ...DATA, insights: INSIGHTS });

    expect(body).toMatch(/Italy[\s\S]*?>8</);
    expect(body).toContain('67%');
    expect(body).toContain('Unknown');
  });

  it('shows who is active now', () => {
    expect(page({ ...DATA, insights: INSIGHTS })).toMatch(/class="value[^"]*"[^>]*>3<\/span><span class="label[^>]*>Active now/);
  });

  it('draws the daily retention curve and the cohort table', () => {
    const body = page({ ...DATA, insights: INSIGHTS });

    expect(body).toContain('<polyline');
    expect(body).toMatch(/<td[^>]*>2026-11-23<\/td><td[^>]*>5<\/td>[\s\S]*?<td[^>]*>40%<\/td><td[^>]*>20%<\/td><td[^>]*>-<\/td>/);
  });

  it('says so when the insights could not load', () => {
    expect(page(DATA)).toContain("Couldn't load these charts.");
  });
});
