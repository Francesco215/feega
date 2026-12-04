import assert from 'node:assert/strict';
import { openPanel } from './harness.mts';

const ICON_PX = 14;
const TOLERANCE_PX = 1;

const panel = await openPanel(process.env.INSPECT_APP_ROOT!);
const { page } = panel;

for (const mode of ['design', 'navigate']) {
  await page.locator(`[data-testid=strip] [data-mode=${mode}]`).click();
  for (const segment of ['design', 'navigate']) {
    const icon = (await page.locator(`[data-testid=strip] [data-mode=${segment}] svg`).boundingBox())!;
    assert.ok(Math.abs(icon.width - ICON_PX) <= TOLERANCE_PX && Math.abs(icon.height - ICON_PX) <= TOLERANCE_PX, `${segment} icon is full size while ${mode} is active (${icon.width}x${icon.height})`);
  }
}
console.log('ok strip mode icons');
await panel.close();
