import { describe, expect, it } from 'vitest';
import { Stack } from '../../cli/lib/scaffold/stacks';
import { Template } from '../../cli/lib/scaffold/templates';
import { NoAppAction, NO_APP_MENU, choiceAt, noAppAction } from './no-app';

describe('no app here', () => {
  it('the menu offers the two options', () => {
    expect(NO_APP_MENU).toBe('No app found in this folder.\n  1. Open another folder\n  2. Make a new app here');
  });

  it('1 opens another folder', () => {
    expect(noAppAction('1')).toBe(NoAppAction.OpenFolder);
  });

  it('2 makes a new app', () => {
    expect(noAppAction(' 2 ')).toBe(NoAppAction.NewApp);
  });

  it('anything else leaves', () => {
    expect(noAppAction('')).toBe(NoAppAction.Leave);
    expect(noAppAction('3')).toBe(NoAppAction.Leave);
  });

  it('a choice is picked by number or by value', () => {
    const stacks = Object.values(Stack);
    expect(choiceAt(stacks, '1')).toBe(Stack.ReactVite);
    expect(choiceAt(stacks, Stack.Astro)).toBe(Stack.Astro);
    expect(choiceAt(stacks, '')).toBe(Stack.ReactVite);
    expect(choiceAt(stacks, '99')).toBeNull();
    expect(choiceAt(Object.values(Template), '2')).toBe(Object.values(Template)[1]);
  });
});
