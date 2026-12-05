import { describe, expect, it } from 'vitest';
import { clickMiss, startupHint, terminalLine } from './source-missing';

describe('clickMiss', () => {
  it('says the source cannot be found and gives a next step', () => {
    const text = clickMiss('astro');

    expect(text).toContain("Feega can't find the source for this element");
    expect(text).toMatch(/restart|update/i);
  });

  it('gives the same message for a framework it has no row for', () => {
    expect(clickMiss('some-new-framework')).toContain("Feega can't find the source for this element");
    expect(clickMiss(null)).toContain("Feega can't find the source for this element");
  });
});

describe('startupHint', () => {
  it('names the framework', () => {
    expect(startupHint('astro')).toContain('Astro');
    expect(startupHint('sveltekit')).toContain('SvelteKit');
  });

  it('names no framework when it is unknown', () => {
    expect(startupHint(null)).not.toMatch(/undefined|null/);
  });
});

describe('terminalLine', () => {
  it('is one line naming the framework', () => {
    const line = terminalLine('astro');

    expect(line).toContain('Astro');
    expect(line).not.toContain('\n');
  });
});
