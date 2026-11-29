import { SITE_URL } from '../links';
import { templateMeta } from './meta';
import { shotPath, templatePath } from './paths';
import { Theme, type FontNeed, type Template } from './template';

export const HEIGHT_MESSAGE = 'feega-preview-height';

const FONTS_ORIGIN = 'https://fonts.googleapis.com/css2';

const familyParam = (font: FontNeed) => `family=${font.family.replace(/ /g, '+')}:wght@${[...font.weights].sort((a, b) => a - b).join(';')}`;

export const fontsHref = (fonts: readonly FontNeed[]): string | undefined =>
  fonts.length === 0 ? undefined : `${FONTS_ORIGIN}?${fonts.map(familyParam).join('&')}&display=swap`;

export const fontsLinkTag = (fonts: readonly FontNeed[]): string | undefined => {
  const href = fontsHref(fonts);

  return href ? `<link rel="stylesheet" href="${href}" />` : undefined;
};

const PREVIEW_SCRIPT = `
const apply = () => { document.documentElement.dataset.theme = location.hash === '#light' ? 'light' : 'dark'; };
const report = () => parent.postMessage({ type: '${HEIGHT_MESSAGE}', height: Math.ceil(document.documentElement.getBoundingClientRect().height) }, '*');
apply();
addEventListener('hashchange', apply);
new ResizeObserver(report).observe(document.documentElement);
addEventListener('load', report);
`;

const LIVE_SOURCE = 'live-preview';

const attr = (text: string) => text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

const BADGE_CSS = `.feega-live[hidden]{display:none}.feega-live{position:fixed;right:16px;bottom:16px;z-index:2147483647;display:flex;align-items:center;gap:8px;padding:10px 16px;border-radius:999px;background:#111;color:#fff;font:500 14px/1 system-ui,sans-serif;text-decoration:none;box-shadow:0 6px 24px rgba(0,0,0,.25)}.feega-live b{color:#ff5100}`;

const BADGE_SCRIPT = `
if (window.top === window) {
  document.querySelector('.feega-live').hidden = false;
}
`;

const badge = (href: string, name: string) => `<a class="feega-live" hidden href="${attr(href)}"><b>feega</b> get ${attr(name)}</a>`;

export function previewDocument(template: Template, parts: { markup: string; css: string }, tokensCss: string): string {
  const fonts = fontsHref(template.fonts);
  const page = `${SITE_URL}${templatePath(template.id)}`;
  const meta = templateMeta(template);
  const image = `${SITE_URL}${shotPath(template.id, Theme.Dark)}`;

  return `<!doctype html>
<html lang="en" data-theme="dark">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${attr(template.name)} live preview | Feega</title>
<meta name="robots" content="noindex" />
<meta name="description" content="${attr(meta.description)}" />
<meta property="og:title" content="${attr(meta.title)}" />
<meta property="og:description" content="${attr(meta.description)}" />
<meta property="og:url" content="${page}" />
<meta property="og:image" content="${image}" />
<meta name="twitter:card" content="summary_large_image" />
${fonts ? `<link rel="stylesheet" href="${fonts}" />` : ''}
<style>
${tokensCss}
html,body{margin:0}
body{background:var(--feega-bg)}
${parts.css}
${BADGE_CSS}
</style>
</head>
<body>
${parts.markup}
${badge(`${page}?utm_source=${LIVE_SOURCE}`, template.name)}
<script>${PREVIEW_SCRIPT}${BADGE_SCRIPT}</script>
</body>
</html>
`;
}
