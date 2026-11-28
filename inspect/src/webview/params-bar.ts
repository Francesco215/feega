import type { ComponentRow } from '../host/component-list';
import { assignExamples, fillRoute, matchRoute, pathParts, type PathPart } from '../route-match';
import type { Controls } from './canvas-card';
import { bestExample } from './component-props';
import { exampleLabel } from './components';
import { edgePresets } from './edge-presets';
import type { PageRow } from './pages';

export enum VariantGroup {
  Default = 'default',
  Code = 'code',
  Edge = 'edge'
}

export type Variant = { id: string | null; label: string; group: VariantGroup };

export const GROUP_HEADING: Record<VariantGroup, string | null> = {
  [VariantGroup.Default]: null,
  [VariantGroup.Code]: 'From your code',
  [VariantGroup.Edge]: 'Edge cases'
};

export type PageBar = { row: PageRow; parts: PathPart[] };

const DEFAULT_LABEL = 'Default';
const CUSTOM_LABEL = 'Custom';

export function pageBarOf(rows: PageRow[], path: string): PageBar | null {
  const dynamic = rows.filter((candidate) => candidate.dynamic);
  const assigned = assignExamples(dynamic.map((candidate) => candidate.route), [path]);
  const found = dynamic.find((candidate) => assigned[candidate.route].length > 0);

  return found ? { row: found, parts: pathParts(found.route, path) } : null;
}

export function slugPath(pattern: string, path: string, name: string, value: string): string | null {
  return fillRoute(pattern, { ...matchRoute(pattern, path), [name]: value });
}

export function variantsOf(row: ComponentRow, chosen: string | undefined, controls: Controls): Variant[] {
  const base = bestExample(row, chosen)?.props ?? {};
  const code = row.examples.map((example) => ({ id: example.id, label: exampleLabel(example), group: VariantGroup.Code }));
  const edge = edgePresets(controls, base).map((preset) => ({ id: preset.id, label: preset.label, group: VariantGroup.Edge }));

  return [{ id: null, label: DEFAULT_LABEL, group: VariantGroup.Default }, ...code, ...edge];
}

export function variantLabelOf(row: ComponentRow, chosen: string | undefined, edits: Record<string, unknown>, controls: Controls): string {
  if (Object.keys(edits).length > 0) {
    return CUSTOM_LABEL;
  }

  const found = variantsOf(row, chosen, controls).find((variant) => variant.id === chosen);

  return found?.label ?? DEFAULT_LABEL;
}
