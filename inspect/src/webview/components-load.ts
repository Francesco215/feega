import type { ComponentRow } from '../host/component-list';
import type { ComponentExample } from '../host/component-examples';

export enum Listing {
  Loading = 'loading',
  Done = 'done'
}

export type ExamplesFound = { file: string; name: string; examples: ComponentExample[] };

export function emptyText(listing: Listing, hasRows: boolean): string {
  if (listing === Listing.Loading) {
    return 'Loading components…';
  }

  return hasRows ? 'No component matches.' : 'No components found in this project.';
}

export const withExamples = (rows: ComponentRow[], found: ExamplesFound): ComponentRow[] =>
  rows.map((row) => (row.file === found.file && row.name === found.name ? { ...row, examples: found.examples } : row));
