import { readFileSync } from 'node:fs';
import { chromium, type Browser } from '@playwright/test';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const MIN_WINDOW_WIDTH = 900;
const css = ['tokens.css', '../../../inspect/src/webview/tab-bar.css', 'style.css'].map((file) => readFileSync(new URL(file, import.meta.url), 'utf8')).join('\n');

const bar = `<div id="bar">
  <button class="home"></button>
  <button class="tab view on"><span class="name">traidue · page</span></button>
  <button class="tab view"><span class="name">traidue · components</span></button>
  <button class="add"></button>
  <span class="grow"></span>
  <div class="invite"><span class="text">Create a free account to keep your recent projects and get new templates</span><button class="pill primary small">sign in</button><button class="pill outline small">later</button></div>
  <button class="chip"><span class="avatar"></span><span>guest</span></button>
</div><main></main>`;

let browser: Browser;

beforeAll(async () => {
  browser = await chromium.launch();
});

afterAll(async () => {
  await browser.close();
});

describe('sign-in invite in the tab bar', () => {
  it('keeps the guest chip and both pills inside a minimum-width window', async () => {
    const page = await browser.newPage({ viewport: { width: MIN_WINDOW_WIDTH, height: 600 } });
    await page.setContent(`<style>${css}</style>${bar}`);

    const right = (selector: string) => page.locator(selector).evaluate((el) => el.getBoundingClientRect().right);
    const clipped = (selector: string) => page.locator(selector).evaluate((el) => el.scrollWidth > el.clientWidth + 1);

    expect(await right('.chip')).toBeLessThanOrEqual(MIN_WINDOW_WIDTH);
    expect(await right('.pill.outline')).toBeLessThanOrEqual(await page.locator('.chip').evaluate((el) => el.getBoundingClientRect().left));
    expect(await clipped('.pill.outline')).toBe(false);
  });
});
