import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, type Locator, type Page } from 'playwright';
import sharp from 'sharp';
import { Framing, framingOf } from './template-framing.ts';

const HERE = dirname(fileURLToPath(import.meta.url));
const LIBRARY = resolve(HERE, '../../packages/library');
const PAGE = resolve(LIBRARY, 'preview/index.html');
const OUT = resolve(HERE, '../static/templates-shots');
const PRO_DIST = process.env.PRO_DIST;
const VIEWPORT = { width: 1280, height: 900 };
const SCALE = 3;
const THUMB = { width: 640, height: 400 };
const POSTER = { width: 960, height: 540 };
const QUALITY = 78;
const FILL = { width: 0.72, height: 0.62 };
const MAX_ZOOM = 3;
const THEMES = ['light', 'dark'] as const;
const FULL_PAGE_CSS =
  'body{padding:0!important}.intro,.item > h2{display:none}.item{max-width:none!important;margin:0!important}.frame{border-radius:0!important;margin:0!important;box-shadow:none!important}';

const HOVERS: Record<string, { target: string; x: number }> = {
  'glass-button': { target: '.glass', x: 0.3 }
};

type Theme = (typeof THEMES)[number];
type Size = { width: number; height: number };
type Box = { x: number; y: number; width: number; height: number };

const freeIds = readdirSync(resolve(LIBRARY, 'items'));
const proIds = readdirSync(resolve(LIBRARY, 'pro'));
const only = process.argv.slice(2);
const picks = only.length ? only : freeIds;

function proPage(id: string): string {
  if (!PRO_DIST) {
    throw new Error(`${id} is pro: set PRO_DIST to the built feega-library-pro dist`);
  }

  const markup = readFileSync(join(PRO_DIST, id, 'html', 'index.html'), 'utf8');
  const css = readFileSync(join(PRO_DIST, id, 'html', 'style.css'), 'utf8');
  const frames = THEMES.map((theme) => `<div class="frame" data-theme="${theme}" data-frame="${id}-${theme}">${markup}</div>`).join('\n');
  const html = `<!doctype html><html><head><meta charset="utf-8" /><style>${readFileSync(resolve(LIBRARY, 'tokens.css'), 'utf8')}
body{margin:0}.frame{position:relative;overflow:hidden}
${css}</style></head><body>${frames}</body></html>`;
  const file = join(mkdtempSync(join(tmpdir(), 'feega-shot-')), 'index.html');
  writeFileSync(file, html);
  return file;
}

function union(boxes: Box[]): Box {
  const left = Math.min(...boxes.map((b) => b.x));
  const top = Math.min(...boxes.map((b) => b.y));
  const right = Math.max(...boxes.map((b) => b.x + b.width));
  const bottom = Math.max(...boxes.map((b) => b.y + b.height));
  return { x: left, y: top, width: right - left, height: bottom - top };
}

async function targetsOf(frame: Locator, id: string): Promise<Locator[]> {
  const { mode, target } = framingOf(id);
  const all = await frame.locator(target!).all();
  if (mode === Framing.Single) {
    return all.slice(0, 1);
  }

  return all;
}

async function isolate(page: Page, frame: Locator, id: string, targets: Locator[]) {
  const { width, knobs } = framingOf(id);
  await frame.locator(':scope > *').first().evaluate((el, values) => {
    for (const [name, value] of Object.entries(values)) {
      el.setAttribute(name, value);
    }
  }, knobs ?? {});

  for (const target of targets) {
    await target.evaluate((el, max) => {
      el.setAttribute('data-shot', '');
      if (max) {
        (el as HTMLElement).style.width = `${max}px`;
      }
    }, width);
  }

  const backdrop = await frame.locator(':scope > *').first().evaluate((el) => {
    const style = getComputedStyle(el);
    const css = `background-color:${style.backgroundColor}!important;background-image:${style.backgroundImage}!important;background-size:${style.backgroundSize}!important`;
    (el as HTMLElement).style.background = 'transparent';
    return css;
  });
  await page.addStyleTag({
    content: `html{padding:${VIEWPORT.height}px ${VIEWPORT.width}px!important;width:${VIEWPORT.width}px!important;box-sizing:content-box!important}html,body{${backdrop}}::backdrop{background:transparent!important;backdrop-filter:none!important}body *:not([data-shot]):not(:has([data-shot])):not([data-shot] *){visibility:hidden!important}`
  });
}

async function openIn(frame: Locator, selector: string) {
  await frame.locator(selector).first().evaluate((el) => {
    if (el instanceof HTMLDialogElement) {
      el.showModal();
      return;
    }

    el.setAttribute('open', '');
  });
}

async function background(raw: Buffer): Promise<string> {
  const { data } = await sharp(raw).extract({ left: 1, top: 1, width: 1, height: 1 }).raw().toBuffer({ resolveWithObject: true });
  return `rgb(${data[0]},${data[1]},${data[2]})`;
}

async function fullShot(frame: Locator, size: Size): Promise<Buffer> {
  const raw = await frame.screenshot();
  const fill = await background(raw);
  const scaled = await sharp(raw).resize({ width: size.width }).toBuffer();
  const { height } = await sharp(scaled).metadata();

  const padded = await sharp(scaled)
    .extend({ bottom: Math.max(0, size.height - (height ?? 0)), background: fill })
    .toBuffer();

  return sharp(padded)
    .extract({ left: 0, top: 0, width: size.width, height: size.height })
    .toBuffer();
}

async function framedShot(page: Page, frame: Locator, id: string, sizes: Size[]): Promise<Buffer[]> {
  const { open } = framingOf(id);
  if (open) {
    await openIn(frame, open);
  }

  const targets = await targetsOf(frame, id);
  await isolate(page, frame, id, targets);
  const scroll = await page.evaluate(() => ({ x: window.scrollX, y: window.scrollY }));
  const seen = union((await Promise.all(targets.map((t) => t.boundingBox()))).filter((b): b is Box => b !== null));
  const box = { ...seen, x: seen.x + scroll.x, y: seen.y + scroll.y };
  await page.waitForTimeout(250);
  await hoverIn(page, frame, id);

  return Promise.all(
    sizes.map(async (size) => {
      const zoom = Math.min((size.width * FILL.width) / box.width, (size.height * FILL.height) / box.height, MAX_ZOOM);
      const width = size.width / zoom;
      const height = size.height / zoom;
      const clip = { x: box.x + box.width / 2 - width / 2, y: box.y + box.height / 2 - height / 2, width, height };
      const raw = await page.screenshot({ clip, fullPage: true });

      return sharp(raw).resize(size).png().toBuffer();
    })
  );
}

async function hoverIn(page: Page, frame: Locator, id: string) {
  const hover = HOVERS[id];
  if (!hover) {
    return;
  }

  const target = frame.locator(hover.target);
  await target.scrollIntoViewIfNeeded();
  const box = (await target.boundingBox())!;
  await page.mouse.move(box.x + box.width * hover.x, box.y + box.height / 2, { steps: 4 });
  await page.waitForTimeout(700);
}

async function shoot(page: Page, id: string, theme: Theme, sizes: Size[]): Promise<Buffer[]> {
  const frame = page.locator(`[data-frame="${id}-${theme}"]`);
  await frame.scrollIntoViewIfNeeded();
  await page.mouse.move(0, 0);
  await page.waitForTimeout(250);

  if (framingOf(id).mode === Framing.Full) {
    await hoverIn(page, frame, id);
    return Promise.all(sizes.map((size) => fullShot(frame, size)));
  }

  return framedShot(page, frame, id, sizes);
}

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();

for (const id of picks) {
  const pro = proIds.includes(id);
  const sizes = pro ? [THUMB, POSTER] : [THUMB];

  for (const theme of THEMES) {
    const page = await browser.newPage({ viewport: VIEWPORT, deviceScaleFactor: SCALE });
    await page.goto(`file://${pro ? proPage(id) : PAGE}`);
    await page.addStyleTag({ content: FULL_PAGE_CSS });
    await page.evaluate(() => document.fonts.ready);

    const [thumb, poster] = await shoot(page, id, theme, sizes);
    await sharp(thumb).webp({ quality: QUALITY }).toFile(resolve(OUT, `${id}-${theme}.webp`));
    if (poster && theme === 'light') {
      await sharp(poster).webp({ quality: QUALITY }).toFile(resolve(OUT, `${id}.webp`));
    }

    await page.close();
  }

  const preview = resolve(LIBRARY, 'pro', id, 'preview.webp');
  if (pro && existsSync(preview)) {
    copyFileSync(resolve(OUT, `${id}-light.webp`), preview);
  }
}

await browser.close();
console.log(`${picks.length} templates, ${picks.length * THEMES.length} thumbnails`);
