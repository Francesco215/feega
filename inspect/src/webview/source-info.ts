import type { LayerNode } from '../messages';

const PAGE_FILES = new Set(['(html)', '(page)']);

const hasFile = (node: LayerNode): boolean => node.source !== null && !PAGE_FILES.has(node.source.file);

const stamped = (node: LayerNode): boolean => hasFile(node) || node.children.some(stamped);

export const hasSourceInfo = (layers: LayerNode[]): boolean => layers.length === 0 || layers.some(stamped);
