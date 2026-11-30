import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { openPanel } from './harness.mts';

const APP = process.env.INSPECT_APP_ROOT!;
const SHOTS = process.env.SHOTS!;
const NAME = process.env.SHOT_NAME ?? 'layers';
mkdirSync(SHOTS, { recursive: true });

const panel = await openPanel(APP);
const { page } = panel;
await page.waitForTimeout(5000);

for (let i = 0; i < 30; i++) {
  await page.locator('[aria-label=Expand]').evaluateAll((els) => els.forEach((e) => (e as HTMLElement).click()));
  await page.waitForTimeout(150);
}

console.log('rows', await page.locator('[data-layer] .tree-name').allInnerTexts());
await page.screenshot({ path: join(SHOTS, `${NAME}.png`) });

const component = page.locator('.tree-name.component', { hasText: process.env.PICK ?? '' }).first();
await component.click();
await page.waitForTimeout(800);
await page.screenshot({ path: join(SHOTS, `${NAME}-selected.png`) });

await panel.close();
