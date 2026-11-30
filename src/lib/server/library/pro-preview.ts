import { PREVIEW_SCRIPT } from '../../../../packages/library/src/live-preview';
import tokensCss from '../../../../packages/library/tokens.css?raw';
import { ProFetch, proFiles, type ProStore } from './pro-library';

type FontNeed = { family: string; weights: number[] };

type ProManifest = { id: string; name: string; fonts: FontNeed[] };

type PageManifest = { id: string; name: string; parts: string[] };

export type ProSubject = { name: string; fonts: FontNeed[]; parts: string[] };

export type PreviewParts = { markup: string; css: string };

const MANIFESTS = import.meta.glob<ProManifest>('../../../../packages/library/pro/*/manifest.json', { eager: true, import: 'default' });

const PAGES = import.meta.glob<PageManifest>('../../../../packages/library/pages/*/manifest.json', { eager: true, import: 'default' });

const BY_ID = new Map(Object.values(MANIFESTS).map((manifest) => [manifest.id, manifest]));

const itemSubject = (manifest: ProManifest): ProSubject => ({ name: manifest.name, fonts: manifest.fonts, parts: [manifest.id] });

function pageSubject(page: PageManifest): ProSubject | null {
  const parts = page.parts.map((id) => BY_ID.get(id));
  if (parts.some((part) => !part)) {
    return null;
  }

  return { name: page.name, fonts: (parts as ProManifest[]).flatMap((part) => part.fonts), parts: page.parts };
}

const PAGE_BY_ID = new Map(Object.values(PAGES).map((page) => [page.id, page]));

export function proSubject(id: string): ProSubject | null {
  const item = BY_ID.get(id);
  if (item) {
    return itemSubject(item);
  }

  const page = PAGE_BY_ID.get(id);

  return page ? pageSubject(page) : null;
}

const PREVIEW_FRAMEWORK = 'html';
const MARKUP_FILE = 'index.html';
const STYLE_FILE = 'style.css';

const everyone = async () => true;

async function partOf(store: ProStore, id: string): Promise<PreviewParts | null> {
  const result = await proFiles(store, everyone, id, PREVIEW_FRAMEWORK);
  if (result.kind !== ProFetch.Served) {
    return null;
  }

  const content = (path: string) => result.files.find((file) => file.path === path)?.content ?? '';

  return { markup: content(MARKUP_FILE), css: content(STYLE_FILE) };
}

export async function proPreviewParts(store: ProStore, subject: ProSubject): Promise<PreviewParts | null> {
  const parts = await Promise.all(subject.parts.map((id) => partOf(store, id)));
  if (parts.some((part) => !part)) {
    return null;
  }

  const found = parts as PreviewParts[];

  return { markup: found.map((part) => part.markup).join('\n'), css: found.map((part) => part.css).join('\n') };
}

const FONTS_ORIGIN = 'https://fonts.googleapis.com/css2';

const familyParam = (font: FontNeed) => `family=${font.family.replace(/ /g, '+')}:wght@${[...font.weights].sort((a, b) => a - b).join(';')}`;

function mergedFonts(fonts: FontNeed[]): FontNeed[] {
  const weights = new Map<string, Set<number>>();
  for (const font of fonts) {
    weights.set(font.family, new Set([...(weights.get(font.family) ?? []), ...font.weights]));
  }

  return [...weights].map(([family, set]) => ({ family, weights: [...set] }));
}

function fontsLink(fonts: FontNeed[]): string {
  const merged = mergedFonts(fonts);
  if (merged.length === 0) {
    return '';
  }

  return `<link rel="stylesheet" href="${FONTS_ORIGIN}?${merged.map(familyParam).join('&')}&display=swap" />`;
}

const attr = (text: string) => text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

export function proPreviewDocument(subject: ProSubject, parts: PreviewParts): string {
  return `<!doctype html>
<html lang="en" data-theme="dark">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${attr(subject.name)} live preview | Feega</title>
<meta name="robots" content="noindex" />
${fontsLink(subject.fonts)}
<style>
${tokensCss}
html,body{margin:0}
body{background:var(--feega-bg)}
${parts.css}
</style>
</head>
<body>
${parts.markup}
<script>${PREVIEW_SCRIPT}</script>
</body>
</html>
`;
}
