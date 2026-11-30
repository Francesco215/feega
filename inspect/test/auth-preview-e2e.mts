import { mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, type Frame, type Page } from '@playwright/test';
import { devProxy } from '../src/host/dev-proxy.ts';
import { cookieApp, listen, oauthApp, provider, SIGNED_IN, SIGNED_OUT } from './fixtures/auth-apps/apps.ts';

const SHOTS = process.env.SHOTS ?? join(homedir(), 'Documents/feega-videos/shots/2026-11-30-auth');
const editorPage = (preview: string) => `<html><body style="margin:0"><iframe id="app" src="${preview}" style="width:100vw;height:100vh;border:0"></iframe></body></html>`;

async function editorFor(preview: string): Promise<string> {
  const server = createServer((_req, res) => res.writeHead(200, { 'content-type': 'text/html' }).end(editorPage(preview)));
  return listen(server);
}

const appFrame = (page: Page): Frame => page.frames().find((f) => f !== page.mainFrame())!;

async function stateIn(page: Page): Promise<string> {
  await page.waitForTimeout(400);
  return (await appFrame(page).locator('#state').textContent().catch(() => null)) ?? `left the preview: ${appFrame(page).url()}`;
}

function expectState(label: string, got: string, want: string) {
  const ok = got === want;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}: ${got}`);
  if (!ok) {
    process.exitCode = 1;
  }
}

async function shot(page: Page, name: string) {
  await page.screenshot({ path: join(SHOTS, `${name}.png`) });
}

async function cookieFlow(browser: Awaited<ReturnType<typeof chromium.launch>>) {
  const proxy = await devProxy(await listen(cookieApp()), tmpdir());
  const editor = await editorFor(proxy.url);
  const context = await browser.newContext({ viewport: { width: 900, height: 500 } });
  const first = await context.newPage();
  await first.goto(editor);
  expectState('cookie app starts signed out', await stateIn(first), SIGNED_OUT);
  await shot(first, '1-cookie-login-form');

  await appFrame(first).locator('#login').click();
  expectState('login in the preview', await stateIn(first), SIGNED_IN);
  await shot(first, '2-cookie-signed-in');

  await first.reload();
  expectState('still signed in after reload', await stateIn(first), SIGNED_IN);

  const second = await context.newPage();
  await second.goto(editor);
  expectState('signed in in another tab', await stateIn(second), SIGNED_IN);
  await shot(second, '3-cookie-second-tab');

  await appFrame(first).locator('#logout').click();
  expectState('logout in the app', await stateIn(first), SIGNED_OUT);
  await second.reload();
  expectState('the other tab is signed out too', await stateIn(second), SIGNED_OUT);
  await shot(second, '4-cookie-second-tab-signed-out');
  await context.close();
  proxy.close();
}

async function oauthFlow(browser: Awaited<ReturnType<typeof chromium.launch>>) {
  const auth = await listen(provider());
  const app = await listen(oauthApp(auth));
  const proxy = await devProxy(app, tmpdir());
  const preview = new URL(proxy.url).origin;
  const editor = await editorFor(proxy.url);
  const context = await browser.newContext({ viewport: { width: 900, height: 500 } });
  await context.route(`${app}/**`, (route) => route.fulfill({ status: 302, headers: { location: route.request().url().replace(app, preview) } }));
  const page = await context.newPage();
  await page.goto(editor);
  await appFrame(page).locator('#login').click();
  await shot(page, '5-oauth-provider');
  await appFrame(page).locator('#allow').click();
  expectState('provider login returns to the preview', await stateIn(page), SIGNED_IN);
  expectState('the frame is the preview', new URL(appFrame(page).url()).origin, preview);
  await shot(page, '6-oauth-signed-in');
  await context.close();
  proxy.close();
}

mkdirSync(SHOTS, { recursive: true });
const browser = await chromium.launch();
await cookieFlow(browser);
await oauthFlow(browser);
await browser.close();
process.exit();
