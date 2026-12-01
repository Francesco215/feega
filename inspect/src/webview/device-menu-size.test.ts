import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const bar = readFileSync(new URL('./DeviceBar.svelte', import.meta.url), 'utf8');
const app = readFileSync(new URL('./App.svelte', import.meta.url), 'utf8');

const menu = bar.match(/<DropdownMenu\.Content[\s\S]*<\/DropdownMenu\.Content>/)?.[0] ?? '';
const outside = bar.replace(menu, '');

describe('device menu size', () => {
  it('edits width × height inside the devices menu', () => {
    expect(menu).toContain('aria-label="Width"');
    expect(outside).not.toContain('aria-label="Width"');
  });

  it('groups back, forward and reload in one cluster', () => {
    const nav = app.match(/<div class="nav"[^>]*>([\s\S]*?)<\/div>/)?.[1] ?? '';

    expect(nav).toContain('Back (⌘[)');
    expect(nav).toContain('Forward (⌘])');
    expect(nav).toContain('Reload (⌘R)');
  });
});
