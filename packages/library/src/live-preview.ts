export const HEIGHT_MESSAGE = 'feega-preview-height';

export const PREVIEW_SCRIPT = `
const apply = () => { document.documentElement.dataset.theme = location.hash === '#light' ? 'light' : 'dark'; };
const report = () => parent.postMessage({ type: '${HEIGHT_MESSAGE}', height: Math.ceil(document.documentElement.getBoundingClientRect().height) }, '*');
apply();
addEventListener('hashchange', apply);
new ResizeObserver(report).observe(document.documentElement);
addEventListener('load', report);
`;

const PREVIEW_ORIGIN = 'https://oh.feega.app';

export const proPreviewUrl = (id: string) => `${PREVIEW_ORIGIN}/api/v1/library/pro/${id}/preview`;
