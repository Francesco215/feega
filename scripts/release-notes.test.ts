import { describe, expect, it } from 'vitest';
import { noteLine } from './release-notes.mjs';

describe('release notes', () => {
  it('una entry diventa una riga col titolo in grassetto e le voci', () => {
    const source = `const entry = { date: '2026-12-02', title: 'Faster Cloud', items: ['Opens in half the steps', "Keeps tabs"] };`;

    expect(noteLine(source)).toBe('- **Faster Cloud**: Opens in half the steps. Keeps tabs');
  });

  it('una entry senza voci è solo il titolo', () => {
    expect(noteLine(`{ title: "Phone layout" }`)).toBe('- **Phone layout**');
  });
});
