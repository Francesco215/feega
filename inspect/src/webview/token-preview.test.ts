import { describe, expect, it } from 'vitest';
import { tokenPreview } from './token-preview';

const ledger = () => {
  const sent: [string, string | null][] = [];

  return { sent, preview: tokenPreview((name, value) => sent.push([name, value])) };
};

describe('tokenPreview', () => {
  it('shows a value on the page as it is tried', () => {
    const { sent, preview } = ledger();
    preview.show('--color-brand', '#ff0000');

    expect(sent).toEqual([['--color-brand', '#ff0000']]);
  });

  it('gives the page back when the panel closes without saving', () => {
    const { sent, preview } = ledger();
    preview.show('--color-brand', '#ff0000');
    preview.close('--color-brand');

    expect(sent.at(-1)).toEqual(['--color-brand', null]);
  });

  it('keeps a saved value on the page until the project has caught up', () => {
    const { sent, preview } = ledger();
    preview.show('--color-brand', '#ff0000');
    preview.save('--color-brand');
    preview.close('--color-brand');

    expect(sent).toEqual([['--color-brand', '#ff0000']]);

    preview.caughtUp();

    expect(sent.at(-1)).toEqual(['--color-brand', null]);
  });

  it('does nothing when nothing was tried', () => {
    const { sent, preview } = ledger();
    preview.close('--color-brand');
    preview.caughtUp();

    expect(sent).toEqual([]);
  });
});
