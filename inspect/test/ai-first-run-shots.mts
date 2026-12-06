import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openAcpAgent } from '../src/host/ai/acp-session.ts';
import { openPanel } from './harness.mts';

const SHOTS = process.env.SHOTS_DIR!;
const APP = process.env.INSPECT_APP_ROOT!;
const FAKE = fileURLToPath(new URL('../src/host/ai/fake-acp-agent.mjs', import.meta.url));
const NO_AGENT_MESSAGE = 'No coding agent found on this computer. Install one (Claude Code, Codex…) to chat';
mkdirSync(SHOTS, { recursive: true });

const open = (binaries: string[]) =>
  openPanel(APP, undefined, undefined, {
    env: () => ({ path: ['/bin'], home: '/none', exists: (p) => binaries.some((b) => p === `/bin/${b}`), appName: '', extensions: [] }),
    open: (_launch, deps) => openAcpAgent({ command: process.execPath, args: [FAKE] }, deps)
  });

const detected = await open(['opencode', 'gemini']);
await detected.pickAt('h1');
await detected.page.waitForTimeout(400);
await detected.page.locator('[data-testid=ai-tab]').click();
await detected.page.locator('[data-testid=ai-state][aria-label=Ready]').waitFor({ timeout: 15_000 });
assert.match(await detected.page.locator('[data-testid=ai-agent]').innerText(), /OpenCode/, 'the first detected agent is preselected');
assert.equal(await detected.page.locator('[data-testid=ai-send]').isDisabled(), true, 'send is disabled while the box is empty');
await detected.page.screenshot({ path: join(SHOTS, '1-first-open.png') });
await detected.page.locator('[data-testid=ai-input]').fill('Make this heading bigger');
assert.equal(await detected.page.locator('[data-testid=ai-send]').isDisabled(), false);
await detected.page.screenshot({ path: join(SHOTS, '2-typed.png') });
await detected.page.locator('[data-testid=ai-permissions]').click();
assert.match(await detected.page.locator('[data-testid=ai-permissions]').innerText(), /Approvals: Ask every time/);
await detected.page.screenshot({ path: join(SHOTS, '4-approvals-menu.png') });
await detected.close();

const none = await open([]);
await none.pickAt('h1');
await none.page.waitForTimeout(400);
await none.page.locator('[data-testid=ai-tab]').click();
const input = none.page.locator('[data-testid=ai-input]');
await input.focus();
assert.ok((await none.page.locator('[data-testid=ai-block]').innerText()).includes(NO_AGENT_MESSAGE), 'focusing shows the message');
await input.fill('Make this heading bigger');
await input.press('Enter');
assert.equal(await input.inputValue(), 'Make this heading bigger', 'the text is kept');
assert.ok(await none.page.locator('[data-testid=ai-install]').count(), 'install commands are offered');
await none.page.screenshot({ path: join(SHOTS, '3-no-agent.png') });
await none.close();
