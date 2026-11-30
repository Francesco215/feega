import { COLLECTIONS, inCollection, type Collection, type CollectionChoice } from '../../../packages/library/src/collections';
import { proPreviewUrl } from '../../../packages/library/src/live-preview';
import { pixelSvg } from '../../../packages/pixel-icons/src/pixel';
import { PAGE_CATEGORY } from '../../../packages/library/src/page-model';
import { DetailKind } from './market-detail';
import { COPY, SOURCES, creditLine, labelsOf, pixelIconOf } from '../../../packages/plugin-registry/src/registry';

const SITE_URL = 'https://www.feega.app';
const ICON_CELL = 10;

export enum Shelf {
  Plugins = 'plugins',
  Components = 'components'
}

export type MarketItem = {
  id: string;
  kind: DetailKind;
  name: string;
  byline: string;
  description: string;
  does: readonly string[];
  collection?: string;
  tier: string;
  labels: string[];
  art: string;
  url: string;
  live?: string;
};

export type LibraryManifest = { id: string; name: string; category: string; tier: string; collection: Collection; description?: string };

export const pluginPageUrl = (id: string): string => `${SITE_URL}/plugins/${id}`;

export const componentPageUrl = (id: string): string => `${SITE_URL}/templates/${id}`;

export const componentLiveUrl = (id: string): string => `${SITE_URL}/templates/preview/${id}.html`;

export const componentShotUrl = (id: string): string => `${SITE_URL}/templates-shots/${id}-dark.webp`;

const iconOf = (id: string): string => {
  const icon = pixelIconOf(COPY[id]?.icon);
  return icon ? pixelSvg(icon, ICON_CELL) : '<svg aria-hidden="true"></svg>';
};

const PRO_TIER = 'pro';

const proShotUrl = (id: string): string => `${SITE_URL}/templates-shots/${id}.webp`;

export const MARKETPLACE_PLUGINS: readonly MarketItem[] = SOURCES.map((source) => ({
  id: source.id,
  kind: DetailKind.Plugin,
  name: source.name,
  byline: source.author,
  description: COPY[source.id]?.description ?? source.summary,
  does: [source.summary, creditLine(source.credit)].filter(Boolean),
  tier: source.tier,
  labels: labelsOf(source),
  art: iconOf(source.id),
  url: pluginPageUrl(source.id)
}));

const byName = (a: LibraryManifest, b: LibraryManifest) => a.name.localeCompare(b.name);

export const componentItems = (manifests: readonly LibraryManifest[], collection: CollectionChoice): MarketItem[] =>
  manifests.filter((manifest) => inCollection(manifest, collection)).sort(byName).map((manifest) => ({
    id: manifest.id,
    kind: manifest.category === PAGE_CATEGORY ? DetailKind.Page : DetailKind.Component,
    name: manifest.name,
    byline: manifest.category,
    description: manifest.description ?? manifest.name,
    does: [],
    collection: COLLECTIONS[manifest.collection].label,
    tier: manifest.tier,
    labels: [],
    art: `<img alt="" loading="lazy" src="${manifest.tier === PRO_TIER ? proShotUrl(manifest.id) : componentShotUrl(manifest.id)}">`,
    url: componentPageUrl(manifest.id),
    live: manifest.tier === PRO_TIER ? proPreviewUrl(manifest.id) : componentLiveUrl(manifest.id)
  }));

const PRO_PREVIEW = /^https:\/\/oh\.feega\.app\/api\/v1\/library\/pro\/[a-z0-9-]+\/preview$/;

export const pageAllowed = (url: string): boolean => url.startsWith(`${SITE_URL}/plugins/`) || url.startsWith(`${SITE_URL}/templates/`) || PRO_PREVIEW.test(url);
