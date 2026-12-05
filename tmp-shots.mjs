import { mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';

const OUT = '/private/tmp/claude-501/-Users-andreabuttarelli-Documents-GitHub-dazero/1ef646a9-66cd-4872-b3d2-4ba2df96ee08/scratchpad/stats-funnel';
const BASE = 'http://localhost:5287';
mkdirSync(OUT, { recursive: true });

const admin = createClient(process.env.PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const { data, error } = await admin.auth.admin.generateLink({ type: 'magiclink', email: 'test@dazero.co' });
if (error) throw error;

const browser = await chromium.launch();

async function session(viewport) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  const page = await context.newPage();
  await page.goto(`${BASE}/auth/confirm?type=magiclink&token_hash=${data.properties.hashed_token}`);
  await page.waitForLoadState('networkidle').catch(() => {});
  return page;
}

const wide = await session({ width: 1440, height: 900 });
await wide.goto(`${BASE}/app/admin/stats/funnel?range=30d&_=${Date.now()}`, { waitUntil: 'networkidle', timeout: 120000 });
await wide.screenshot({ path: `${OUT}/funnel-1440.png`, fullPage: true });
console.log('funnel title', await wide.title());

console.log(await wide.locator('[data-testid=sankey-node]').evaluateAll((els) => els.map((e) => e.getAttribute('data-node'))));
await wide.locator('.sankey').screenshot({ path: `${OUT}/sankey-only.png` });
const node = wide.locator('[data-testid=sankey-node][data-node=dev_server_failed] rect');
await node.hover();
await wide.waitForTimeout(300);
await wide.screenshot({ path: `${OUT}/funnel-hover-1440.png`, clip: { x: 0, y: 150, width: 1440, height: 650 } });
await node.click();
await wide.waitForTimeout(300);
await wide.locator('[data-testid=funnel-details]').scrollIntoViewIfNeeded();
await wide.screenshot({ path: `${OUT}/funnel-details-1440.png`, fullPage: true });

await wide.goto(`${BASE}/app/admin/stats/errors?range=30d&_=${Date.now()}`, { waitUntil: 'networkidle', timeout: 120000 });
await wide.screenshot({ path: `${OUT}/errors-1440.png`, fullPage: true });
await wide.locator('[data-testid=error-log] .expand').first().click();
await wide.waitForSelector('[data-testid=error-timeline] li', { timeout: 20000 });
await wide.screenshot({ path: `${OUT}/errors-expanded-1440.png`, fullPage: true });

const phone = await session({ width: 390, height: 844 });
await phone.goto(`${BASE}/app/admin/stats/funnel?range=30d&_=${Date.now()}`, { waitUntil: 'networkidle', timeout: 120000 });
await phone.screenshot({ path: `${OUT}/funnel-390.png`, fullPage: true });
await phone.goto(`${BASE}/app/admin/stats/errors?range=30d&_=${Date.now()}`, { waitUntil: 'networkidle', timeout: 120000 });
await phone.screenshot({ path: `${OUT}/errors-390.png`, fullPage: true });

await browser.close();
