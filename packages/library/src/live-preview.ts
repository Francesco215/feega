export const HEIGHT_MESSAGE = 'feega-preview-height';

export type PreviewSize = { height: number; background: string };

export function measured(doc: Document): PreviewSize {
  const view = doc.defaultView as Window;
  const unpainted = ['', 'transparent', 'rgba(0, 0, 0, 0)'];
  const painted = Array.from(doc.body.children)
    .map((node) => view.getComputedStyle(node).backgroundColor)
    .find((colour) => !unpainted.includes(colour));

  return { height: Math.ceil(doc.documentElement.getBoundingClientRect().height), background: painted ?? view.getComputedStyle(doc.body).backgroundColor };
}

export function previewSize(data: unknown): PreviewSize | null {
  const message = data as { type?: unknown; height?: unknown; background?: unknown } | null;
  if (message?.type !== HEIGHT_MESSAGE) {
    return null;
  }

  const height = Number(message.height);
  if (!(height > 0)) {
    return null;
  }

  return { height, background: typeof message.background === 'string' ? message.background : '' };
}

export const fittedHeight = (reported: number, most: number) => Math.min(reported, most);

export const PREVIEW_SCRIPT = `
const measured = ${measured.toString()};
const apply = () => { document.documentElement.dataset.theme = location.hash === '#light' ? 'light' : 'dark'; };
const report = () => {
  const size = measured(document);
  document.documentElement.style.background = size.background;
  parent.postMessage({ type: '${HEIGHT_MESSAGE}', height: size.height, background: size.background }, '*');
};
apply();
addEventListener('hashchange', () => { apply(); report(); });
new ResizeObserver(report).observe(document.documentElement);
addEventListener('load', report);
`;

const PREVIEW_ORIGIN = 'https://oh.feega.app';

export const proPreviewUrl = (id: string) => `${PREVIEW_ORIGIN}/api/v1/library/pro/${id}/preview`;
