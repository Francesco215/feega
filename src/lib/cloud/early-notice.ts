export type NoticeStore = Pick<Storage, 'getItem' | 'setItem'>;

const KEY = 'feega-cloud-early-notice-seen';
const SEEN = '1';

export const EARLY_NOTICE = {
  title: 'Feega Cloud in the browser is in early development',
  body: 'It can be unstable and supports only some apps. For the full experience, use Feega on your computer: npx feega, the VS Code extension or the desktop app. To collaborate in real time, share a Live link from there.',
  continueLabel: 'Continue to Feega Cloud',
  downloadLabel: 'Get Feega for your computer',
  downloadUrl: 'https://www.feega.app/download'
} as const;

export function noticeSeen(storage: NoticeStore | null): boolean {
  try {
    return storage?.getItem(KEY) === SEEN;
  } catch {
    return false;
  }
}

export function markNoticeSeen(storage: NoticeStore | null): void {
  try {
    storage?.setItem(KEY, SEEN);
  } catch {
    return;
  }
}
