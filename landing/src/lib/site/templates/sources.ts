import { templateById } from './library';
import tokensCss from '../../../../../packages/library/tokens.css?raw';
import { Framework, Tier, type CodeFile, type FrameworkCode, type Template } from './template';

const FILES = import.meta.glob<string>('../../../../../packages/library/items/*/*/*', { query: '?raw', import: 'default' });

const PREFIX = '../../../../../packages/library/items/';

export const TOKENS_CSS: string = tokensCss;

const FILE_ORDER = ['.svelte', '.vue', '.astro', '.tsx', '.html', '.css'];

const rank = (name: string) => FILE_ORDER.findIndex((ext) => name.endsWith(ext));

async function filesOf(id: string, framework: Framework): Promise<readonly CodeFile[]> {
  const dir = `${PREFIX}${id}/${framework}/`;
  const names = Object.keys(FILES).filter((path) => path.startsWith(dir));
  const files = await Promise.all(names.map(async (path) => ({ name: path.slice(dir.length), code: await FILES[path]() })));

  return files.sort((a, b) => rank(a.name) - rank(b.name));
}

export async function codeOf(template: Template): Promise<FrameworkCode> {
  const frameworks = Object.values(Framework);
  const lists = await Promise.all(frameworks.map((f) => (template.tier === Tier.Pro ? [] : filesOf(template.id, f))));

  return Object.fromEntries(frameworks.map((f, i) => [f, lists[i]])) as FrameworkCode;
}

const NO_PARTS = { markup: '', css: '' };

async function stackOf(ids: readonly string[]): Promise<{ markup: string; css: string }> {
  const parts = await Promise.all(ids.map((id) => previewParts(templateById(id)!)));

  return { markup: parts.map((p) => p.markup).join('\n'), css: parts.map((p) => p.css).join('\n') };
}

export async function previewParts(template: Template): Promise<{ markup: string; css: string }> {
  if (template.tier === Tier.Pro) {
    return NO_PARTS;
  }
  if (template.parts.length > 0) {
    return stackOf(template.parts);
  }
  const [markup, css] = await Promise.all(['index.html', 'style.css'].map((name) => FILES[`${PREFIX}${template.id}/html/${name}`]()));

  return { markup, css };
}

const ICON = /<svg[\s\S]*?<\/svg>/g;
const STYLE_BLOCK = /\n*<style[\s\S]*$/;

export type Excerpt = { readonly name: string; readonly code: string };

export async function excerptOf(id: string, framework: Framework): Promise<Excerpt | undefined> {
  const template = templateById(id);
  const file = template && (await codeOf(template))[framework].find((f) => !f.name.endsWith('.css'));

  return file && { name: file.name, code: file.code.replace(ICON, '<svg />').replace(STYLE_BLOCK, '').trimEnd() };
}
