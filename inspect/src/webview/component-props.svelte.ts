import type { ComponentRow } from '../host/component-list';
import type { Controls } from './canvas-card';
import { keyOfComponent } from './components';
import { variantLabelOf, variantsOf } from './params-bar';
import { badgeOf, fieldsOf, focusValues, loadedFrom, parseField, presetsOf, propsFor, savedOf, withEdit, type Chosen, type Edits, type FieldKind, type SavedComponents } from './component-props';

export class ExampleProps {
  chosen = $state<Chosen>({});
  edits = $state<Edits>({});
  controls = $state<Record<string, Controls>>({});
  shown = $state<Record<string, Record<string, unknown>>>({});
  revision = $state<Record<string, number>>({});

  constructor(private readonly changed: () => void) {}

  propsOf = (row: ComponentRow) => propsFor(row, this.chosen[keyOfComponent(row)], this.edits[keyOfComponent(row)] ?? {}, this.controls[keyOfComponent(row)] ?? null);

  focusValuesOf = (row: ComponentRow, seed: Record<string, unknown>) => focusValues(seed, row, this.chosen[keyOfComponent(row)], this.edits[keyOfComponent(row)] ?? {}, this.controls[keyOfComponent(row)] ?? null);

  presetsOf = (row: ComponentRow) => presetsOf(row, this.chosen[keyOfComponent(row)], this.controls[keyOfComponent(row)] ?? null);

  fieldsOf = (row: ComponentRow) => fieldsOf(row, this.chosen[keyOfComponent(row)], this.edits[keyOfComponent(row)] ?? {}, this.controls[keyOfComponent(row)] ?? null);

  badgeOf = (row: ComponentRow) => badgeOf(row, this.chosen[keyOfComponent(row)], this.edits[keyOfComponent(row)] ?? {}, this.shown[keyOfComponent(row)]);

  chosenOf = (row: ComponentRow) => this.chosen[keyOfComponent(row)];

  variantsFor = (row: ComponentRow) => variantsOf(row, this.chosen[keyOfComponent(row)], this.controls[keyOfComponent(row)] ?? null);

  labelOf = (row: ComponentRow) => variantLabelOf(row, this.chosen[keyOfComponent(row)], this.edits[keyOfComponent(row)] ?? {}, this.controls[keyOfComponent(row)] ?? null);

  choose(row: ComponentRow, id: string) {
    const key = keyOfComponent(row);
    this.chosen[key] = id;
    this.dropEdits(key);
    this.reload(key);
  }

  reset(row: ComponentRow) {
    const key = keyOfComponent(row);
    delete this.chosen[key];
    this.dropEdits(key);
    this.reload(key);
  }

  edit(row: ComponentRow, name: string, text: string, kind: FieldKind) {
    this.edits = withEdit(this.edits, keyOfComponent(row), name, text === '' ? undefined : parseField(text, kind));
    this.reload(keyOfComponent(row));
  }

  load(saved: SavedComponents | undefined) {
    const loaded = loadedFrom(saved);
    this.chosen = loaded.chosen;
    this.edits = loaded.edits;
  }

  saved = () => savedOf($state.snapshot(this.chosen), $state.snapshot(this.edits));

  private dropEdits(key: string) {
    const { [key]: _dropped, ...kept } = this.edits;
    this.edits = kept;
  }

  private reload(key: string) {
    this.revision[key] = (this.revision[key] ?? 0) + 1;
    this.changed();
  }
}
