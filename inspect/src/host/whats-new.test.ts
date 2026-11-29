import { describe, expect, it } from 'vitest';
import { CHANGELOG_URL, EmailAsk, memoryNoticeStore, noticesFor, type ChangelogItem } from './whats-new';

const DAY_MS = 86_400_000;

const entries: ChangelogItem[] = [
  { date: '2026-11-29', title: 'Editor fixes', items: ['a'] },
  { date: '2026-11-28', title: 'Route entries', items: ['b'] },
  { date: '2026-11-27', title: 'Account menu', items: ['c'] },
  { date: '2026-11-26', title: 'Older', items: ['d'] }
];

const host = (state = {}, latest: string | null = null) => {
  const store = memoryNoticeStore(state);
  let asked = 0;
  const fetchLatest = async () => (asked++, latest);
  return { store, fetchLatest, asked: () => asked, entries: () => entries };
};

describe('noticesFor', () => {
  it('stays quiet on first install and remembers the version', async () => {
    const h = host();

    const out = await noticesFor(h, '0.3.0', 0);

    expect(out.whatsNew).toBeNull();
    expect((await h.store.read()).seen).toBe('0.3.0');
  });

  it('shows the three newest highlights once after an upgrade', async () => {
    const h = host({ seen: '0.2.9' });

    const first = await noticesFor(h, '0.3.0', 0);
    const again = await noticesFor(h, '0.3.0', 0);

    expect(first.whatsNew).toEqual({ version: '0.3.0', highlights: ['Editor fixes', 'Route entries', 'Account menu'], url: CHANGELOG_URL });
    expect(again.whatsNew).toBeNull();
  });

  it('compares versions by number, not by text', async () => {
    const out = await noticesFor(host({ seen: '0.10.0' }), '0.9.0', 0);

    expect(out.whatsNew).toBeNull();
  });

  it('announces a newer published version', async () => {
    const out = await noticesFor(host({ seen: '0.3.0' }, '0.4.1'), '0.3.0', 0);

    expect(out.update).toBe('0.4.1');
  });

  it('asks the registry at most once a day', async () => {
    const h = host({ seen: '0.3.0' }, '0.3.0');

    await noticesFor(h, '0.3.0', 0);
    await noticesFor(h, '0.3.0', DAY_MS - 1);
    await noticesFor(h, '0.3.0', DAY_MS);

    expect(h.asked()).toBe(2);
  });

  it('ignores a failed registry check', async () => {
    const h = host({ seen: '0.3.0' });
    h.fetchLatest = async () => {
      throw new Error('offline');
    };

    expect((await noticesFor(h, '0.3.0', 0)).update).toBeNull();
  });

  it('asks for the email until it is answered', async () => {
    expect((await noticesFor(host({ seen: '0.3.0' }), '0.3.0', 0)).askEmail).toBe(true);
    expect((await noticesFor(host({ seen: '0.3.0', email: EmailAsk.Done }), '0.3.0', 0)).askEmail).toBe(false);
  });
});
