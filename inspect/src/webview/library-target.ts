import { AddPlace } from '@feega/live-edit/add-node';
import type { LayerNode, Source } from '../messages';

export type LibraryTarget = { target: Source; place: AddPlace };

const MAIN_TAG = 'main';
const BODY_TAG = 'body';

const mapped = (node: LayerNode): node is LayerNode & { source: Source } => node.source !== null && !node.source.file.startsWith('(');

const flatten = (nodes: LayerNode[]): LayerNode[] => nodes.flatMap((node) => [node, ...flatten(node.children)]);

export function libraryTarget(selected: Source | null, layers: LayerNode[]): LibraryTarget | null {
  if (selected) {
    return { target: selected, place: AddPlace.After };
  }

  const all = flatten(layers);
  const main = all.find((node) => node.tag === MAIN_TAG && mapped(node));
  if (main?.source) {
    return { target: main.source, place: AddPlace.Child };
  }

  const last = all.find((node) => node.tag === BODY_TAG)?.children.filter(mapped).at(-1);
  return last?.source ? { target: last.source, place: AddPlace.After } : null;
}
