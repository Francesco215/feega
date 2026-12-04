import assert from 'node:assert/strict';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { ToView } from '../src/messages.ts';
import { openPanel } from './harness.mts';

const SHOTS = join(homedir(), 'Documents/feega-videos/shots/notices-stack');
const panel = await openPanel(process.env.INSPECT_APP_ROOT!);
const { page } = panel;

await page.evaluate((kind) => window.postMessage({ kind, notices: { whatsNew: null, update: '0.9.0', askEmail: true }, updateHow: 'Run npx feega@latest' }, '*'), ToView.Notices);
await page.evaluate((kind) => window.postMessage({ kind, ok: true }, '*'), ToView.Edited);
await page.locator('[data-testid="update-notice"]').waitFor();
await page.waitForTimeout(400);
assert.equal(await page.locator('[data-testid="notice-stack"] [data-testid="close"]').count(), 2);
const left = (await page.locator('aside.left').boundingBox())!;
const stack = (await page.locator('[data-testid="notice-stack"]').boundingBox())!;
assert.ok(stack.x >= left.x && stack.x + stack.width <= left.x + left.width, 'stack sits in the left bar');
assert.ok(Math.abs(stack.y + stack.height + 8 - (left.y + left.height)) <= 2, 'stack sits at the bottom of the left bar');
await page.screenshot({ path: join(SHOTS, '1-stack-of-two.png'), clip: { x: 0, y: left.y + left.height - 260, width: left.width + 20, height: 260 } });

await page.locator('[data-testid="update-notice"] [data-testid="close"]').click();
await page.waitForTimeout(500);
assert.equal(await page.locator('[data-testid="update-notice"]').count(), 0);
assert.equal(await page.locator('[data-testid="email-ask"]').count(), 1);
await page.screenshot({ path: join(SHOTS, '2-after-closing-one.png'), clip: { x: 0, y: left.y + left.height - 260, width: left.width + 20, height: 260 } });

await page.locator('[data-testid="email-ask"] [data-testid="close"]').click();
await page.waitForTimeout(500);
assert.equal(await page.locator('[data-testid="notice-stack"]').count(), 0);
await page.screenshot({ path: join(SHOTS, '3-none.png'), clip: { x: 0, y: left.y + left.height - 260, width: left.width + 20, height: 260 } });
console.log('ok notices stack');
await panel.close();
process.exit(0);
