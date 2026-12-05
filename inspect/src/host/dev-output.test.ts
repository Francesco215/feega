import { describe, expect, it } from 'vitest';
import { Failure, failureOf, localUrlOf, moduleOf } from './dev-output';

describe('the url a dev server prints', () => {
  it('reads Vite past colours and the arrow', () => {
    expect(localUrlOf('  \u001b[32m➜\u001b[39m  \u001b[1mLocal\u001b[22m:   \u001b[36mhttp://127.0.0.1:\u001b[1m61724\u001b[22m/\u001b[39m\n')).toBe('http://127.0.0.1:61724/');
  });

  it('reads Next and Astro', () => {
    expect(localUrlOf('   - Local:        http://localhost:3000')).toBe('http://localhost:3000');
    expect(localUrlOf('┃ Local    http://localhost:4321/')).toBe('http://localhost:4321/');
  });

  it('ignores other lines', () => {
    expect(localUrlOf('ready in 300 ms')).toBeNull();
  });
});

describe('a dev server that cannot start says why', () => {
  it.each([
    ['sh: astro: command not found', Failure.MissingDeps],
    ["'vite' is not recognized as an internal or external command", Failure.MissingDeps],
    ['Error: listen EADDRINUSE: address already in use 127.0.0.1:5173', Failure.PortInUse],
    ["Error [ERR_MODULE_NOT_FOUND]: Cannot find package 'vite' imported from x", Failure.MissingModule],
    ["Error: Cannot find module '@sveltejs/kit'", Failure.MissingModule],
    ['SyntaxError: Unexpected token }', Failure.Syntax]
  ])('%s', (line, failure) => {
    expect(failureOf(line)?.failure).toBe(failure);
  });

  it('keeps the line it matched', () => {
    expect(failureOf('noise\nsh: astro: command not found\n')?.line).toBe('sh: astro: command not found');
  });

  it.each([
    ["Error [ERR_MODULE_NOT_FOUND]: Cannot find package 'vite' imported from /x/vite.config.js", 'vite'],
    ["Error: Cannot find module '@sveltejs/kit'\nRequire stack:", '@sveltejs/kit'],
    ['Error: Cannot find module "left-pad"', 'left-pad'],
    ["Cannot find module '@rollup/rollup-win32-x64-msvc'. npm has a bug", '@rollup/rollup-win32-x64-msvc'],
    ['Error: Cannot find module ./relative', null]
  ])('names the missing module in %s', (line, name) => {
    expect(moduleOf(line)).toBe(name);
  });

  it('names the module from a later line when the first matching line is a stack frame', () => {
    const text = "throw new ERR_MODULE_NOT_FOUND(packageName, fileURLToPath(base), null);\n  ^\nError [ERR_MODULE_NOT_FOUND]: Cannot find package 'rollup' imported from /x/vite.js";

    expect(failureOf(text)?.message).toBe('The module "rollup" is missing');
  });

  it('says which module is missing', () => {
    expect(failureOf("Error: Cannot find module 'left-pad'")?.message).toBe('The module "left-pad" is missing');
  });

  it('names the port that is taken and what to do', () => {
    const failed = failureOf('Error: listen EADDRINUSE: address already in use 127.0.0.1:5173');

    expect(failed?.message).toBe('Port 5173 is already in use. Stop the process using it, or pick another port in your dev script, then run Feega again');
  });

  it('keeps the generic port message when the output names no port', () => {
    expect(failureOf('EADDRINUSE')?.message).toBe('The port is already in use. Stop the process using it, or pick another port in your dev script, then run Feega again');
  });

  it('normal output is no failure', () => {
    expect(failureOf('VITE v6 ready in 412 ms')).toBeNull();
  });
});
