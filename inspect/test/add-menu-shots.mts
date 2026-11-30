import { mkdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { openPanel } from './harness.mts';

const APP = process.env.INSPECT_APP_ROOT!;
const SHOTS = join(homedir(), 'Documents/feega-videos/shots/2026-11-30-add-menu');
mkdirSync(SHOTS, { recursive: true });

const check = (label: string, ok: boolean) => {
  console.log(ok ? 'ok  ' : 'FAIL', label);
  if (!ok) {
    process.exitCode = 1;
  }
};

const panel = await openPanel(APP);
const { page } = panel;
await page.waitForTimeout(2500);

const row = page.locator('[data-testid=add-row]');
await row.screenshot({ path: join(SHOTS, '01-toolbar-nothing-selected.png') });
check('Library is enabled with nothing selected', await page.locator('[data-testid=library-button]').isEnabled());

await page.locator('[data-testid=library-button]').click();
await page.locator('[data-testid=library-item]').first().waitFor();
await page.waitForTimeout(1500);
await page.screenshot({ path: join(SHOTS, '02-library-nothing-selected.png') });
check('Insert is enabled with nothing selected', await page.locator('[data-testid=library-insert]').first().isEnabled());
const before = readFileSync(join(APP, 'src/App.svelte'), 'utf8');
await page.locator('[data-testid=library-insert]').first().click();
await page.waitForTimeout(2500);
check('Insert with nothing selected writes into main', readFileSync(join(APP, 'src/App.svelte'), 'utf8') !== before);
await page.keyboard.press('Meta+z');
await page.waitForTimeout(1500);

await panel.pickAt('main');
await page.waitForTimeout(800);
await row.screenshot({ path: join(SHOTS, '03-toolbar-selected.png') });
await page.locator('[data-testid=add-button]').click();
await page.locator('[data-testid=add-menu]').waitFor();
await page.waitForTimeout(400);
await page.screenshot({ path: join(SHOTS, '04-more-menu.png') });
const labels = await page.locator('[data-testid=add-menu] [role=menuitem]').allTextContents();
console.log(labels.map((l) => l.trim()).join(' | '));
check('More menu repeats no toolbar element', !labels.some((l) => ['Text', 'Heading', 'Button', 'Link', 'Image', 'Container', 'Library'].includes(l.trim())));
check('More menu shows the section labels', (await page.locator('[data-testid=add-menu] .heading').allTextContents()).join() === 'Graphics,Icons & logos');
await panel.close?.();
process.exit();
