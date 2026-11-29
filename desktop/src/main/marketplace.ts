import { pixelSvg } from '../../../packages/pixel-icons/src/pixel';
import { COPY, SOURCES, labelsOf, pixelIconOf, type PluginTier } from '../../../packages/plugin-registry/src/registry';

const SITE_URL = 'https://www.feega.app';
const ICON_CELL = 10;

export type MarketplacePlugin = { id: string; name: string; summary: string; author: string; tier: PluginTier; labels: string[]; icon: string };

export const pluginPageUrl = (id: string): string => `${SITE_URL}/plugins/${id}`;

const iconOf = (id: string): string => {
  const icon = pixelIconOf(COPY[id]?.icon);
  return icon ? pixelSvg(icon, ICON_CELL) : '<svg aria-hidden="true"></svg>';
};

export const MARKETPLACE_PLUGINS: readonly MarketplacePlugin[] = SOURCES.map((source) => ({
  id: source.id,
  name: source.name,
  summary: source.summary,
  author: source.author,
  tier: source.tier,
  labels: labelsOf(source),
  icon: iconOf(source.id)
}));
