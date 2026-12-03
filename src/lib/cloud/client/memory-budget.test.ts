import { describe, expect, it } from 'vitest';
import { Budget, budgetOf, keepsDeps } from './memory-budget';

const iphone = { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1', platform: 'iPhone', maxTouchPoints: 5 };
const ipadAsMac = { userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/17.0 Safari/605.1.15', platform: 'MacIntel', maxTouchPoints: 5 };
const mac = { ...ipadAsMac, maxTouchPoints: 0 };
const smallAndroid = { userAgent: 'Mozilla/5.0 (Linux; Android 13) Chrome/120 Mobile', platform: 'Linux armv81', maxTouchPoints: 5, deviceMemory: 2 };

describe('how much memory the browser gives a tab', () => {
  it('is tight on an iPhone', () => {
    expect(budgetOf(iphone)).toBe(Budget.Tight);
  });

  it('is tight on an iPad that says it is a Mac', () => {
    expect(budgetOf(ipadAsMac)).toBe(Budget.Tight);
  });

  it('is tight on a phone that reports little memory', () => {
    expect(budgetOf(smallAndroid)).toBe(Budget.Tight);
  });

  it('is roomy on a computer', () => {
    expect(budgetOf(mac)).toBe(Budget.Roomy);
    expect(budgetOf({ ...mac, deviceMemory: 8 })).toBe(Budget.Roomy);
  });
});

describe('keeping dependencies for the next open', () => {
  it('is skipped when the budget is tight', () => {
    expect(keepsDeps(Budget.Tight)).toBe(false);
  });

  it('happens when the budget is roomy', () => {
    expect(keepsDeps(Budget.Roomy)).toBe(true);
  });
});
