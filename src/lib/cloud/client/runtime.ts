export enum Runtime {
  Join = 'join',
  BrowserVm = 'browser_vm',
  Sandbox = 'sandbox'
}

export type RuntimeInput = { existingSid: string | null; sandboxAllowed: boolean; phone: boolean; forced: boolean };

export type Chosen = { runtime: Runtime.Join; sid: string } | { runtime: Runtime.BrowserVm } | { runtime: Runtime.Sandbox };

const RULES: { when: (input: RuntimeInput) => boolean; then: (input: RuntimeInput) => Chosen }[] = [
  { when: (input) => input.existingSid !== null, then: (input) => ({ runtime: Runtime.Join, sid: input.existingSid as string }) },
  { when: (input) => !input.sandboxAllowed, then: () => ({ runtime: Runtime.BrowserVm }) },
  { when: (input) => input.phone || input.forced, then: () => ({ runtime: Runtime.Sandbox }) }
];

export const runtimeOf = (input: RuntimeInput): Chosen => RULES.find((rule) => rule.when(input))?.then(input) ?? { runtime: Runtime.BrowserVm };
