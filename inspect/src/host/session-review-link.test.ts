import { describe, expect, it } from 'vitest';
import { ToHost, ToView, type HostMessage, type ViewMessage } from '../messages';
import { memoryAccountStore } from './account';
import { memoryOnboardingStore } from './onboarding';
import type { Platform } from './platform';
import { inspectSession } from './session';

const ANSWERS: Record<string, string> = { 'remote get-url origin': 'https://github.com/ada/site.git\n', 'rev-parse --abbrev-ref HEAD': 'feat/hero\n' };

function setup() {
  const sent: ViewMessage[] = [];
  let handle: (m: HostMessage) => unknown = () => undefined;
  const platform = {
    version: '1',
    launcher: '',
    send: (m: ViewMessage) => sent.push(m),
    receive: (h: typeof handle) => void (handle = h),
    settings: () => ({}),
    stored: () => undefined,
    store: async () => undefined,
    log: () => undefined,
    account: memoryAccountStore(),
    onboarding: memoryOnboardingStore(),
    git: () => async (args: string[]) => (args.join(' ') in ANSWERS ? { code: 0, out: ANSWERS[args.join(' ')], err: '' } : { code: 128, out: '', err: 'no upstream' })
  } as unknown as Platform;
  inspectSession(platform, '/w/site');
  return { sent, send: (m: HostMessage) => handle(m) };
}

describe('the share button of the editor', () => {
  it('answers with the review link of the branch and the push to run first', async () => {
    const { sent, send } = setup();
    await send({ kind: ToHost.ReviewLink });

    expect(sent.find((m) => m.kind === ToView.ReviewLink)).toEqual({
      kind: ToView.ReviewLink,
      link: { url: 'https://oh.feega.app/app/cloud/open?repo=ada%2Fsite&ref=feat%2Fhero', mode: 'branch', warning: 'The branch feat/hero is not on GitHub yet: run git push -u origin feat/hero', push: 'git push -u origin feat/hero' }
    });
  });
});
