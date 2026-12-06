import { describe, expect, it } from 'vitest';
import { AGENT_RULES, ASK_KINDS, AskKind, Level, MAX_FILE_CHARS, MAX_PNG_CHARS, answeredOf, argsOf, isAskKind, isLevel, levelAllows, questionOf } from './ask';
import { Access } from './file-path';
import { FRAME_PAYLOADS, FrameType, Payload } from './frame';
import { signToken, verifyToken, TokenFault, type Claims } from './token';

const SECRET = 'secret';
const NOW = 1_700_000_000;
const agent = (over: Partial<Claims> = {}): Claims => ({ sid: 'abcdefghij', role: 'agent', sub: 'user-1', org: 'org-1', exp: NOW + 60, ask: AskKind.Selection, ...over });

describe('ask kinds', () => {
  it('lists the questions the MCP can put to a host', () => {
    expect([...ASK_KINDS].sort()).toEqual(['changes', 'read_file', 'screenshot', 'selection', 'write_file']);
  });

  it('recognises only those', () => {
    expect(isAskKind('screenshot')).toBe(true);
    expect(isAskKind('files')).toBe(false);
    expect(isAskKind(undefined)).toBe(false);
  });
});

describe('ask frames', () => {
  it('carry json both ways', () => {
    expect(FRAME_PAYLOADS[FrameType.Ask]).toBe(Payload.Json);
    expect(FRAME_PAYLOADS[FrameType.Answer]).toBe(Payload.Json);
  });
});

describe('answeredOf', () => {
  it('keeps text and a png within the cap', () => {
    expect(answeredOf({ text: 'a', png: 'iVBOR' })).toEqual({ text: 'a', png: 'iVBOR' });
  });

  it('drops a png over the cap', () => {
    expect(answeredOf({ text: null, png: 'x'.repeat(MAX_PNG_CHARS + 1) })).toEqual({ text: null, png: null });
  });

  it('keeps the reason a host gave for refusing', () => {
    expect(answeredOf({ text: null, png: null, error: 'no such file' })).toEqual({ text: null, png: null, error: 'no such file' });
  });

  it('turns anything else into no answer', () => {
    expect(answeredOf(null)).toEqual({ text: null, png: null });
    expect(answeredOf({ text: 4, png: {} })).toEqual({ text: null, png: null });
  });
});

describe('argsOf', () => {
  it('keeps a path and the content to write', () => {
    expect(argsOf({ path: 'src/a.ts', content: 'x' }, Access.Write)).toEqual({ path: 'src/a.ts', content: 'x' });
    expect(argsOf({ path: 'src/a.ts' }, Access.Write)).toEqual({ path: 'src/a.ts' });
  });

  it('refuses what has no path, a path outside the project, or content over the cap', () => {
    expect(argsOf(null, Access.Write)).toBeNull();
    expect(argsOf({ content: 'x' }, Access.Write)).toBeNull();
    expect(argsOf({ path: '../x' }, Access.Write)).toBeNull();
    expect(argsOf({ path: '.env' }, Access.Write)).toBeNull();
    expect(argsOf({ path: 'a', content: 'x'.repeat(MAX_FILE_CHARS + 1) }, Access.Write)).toBeNull();
    expect(argsOf({ path: 'a', content: 4 }, Access.Write)).toBeNull();
  });
});

describe('questionOf', () => {
  it('needs nothing for the questions about the editor', () => {
    expect(questionOf(AskKind.Changes, null)).toEqual({ ok: true });
  });

  it('needs a path to read and a path with content to write', () => {
    expect(questionOf(AskKind.ReadFile, { path: 'a.ts' })).toEqual({ ok: true, args: { path: 'a.ts' } });
    expect(questionOf(AskKind.ReadFile, {})).toEqual({ ok: false });
    expect(questionOf(AskKind.WriteFile, { path: 'a.ts' })).toEqual({ ok: false });
    expect(questionOf(AskKind.WriteFile, { path: 'a.ts', content: '' })).toEqual({ ok: true, args: { path: 'a.ts', content: '' } });
  });

  it('refuses to write a file that runs code, and still reads it', () => {
    expect(questionOf(AskKind.WriteFile, { path: 'package.json', content: '{}' })).toEqual({ ok: false });
    expect(questionOf(AskKind.WriteFile, { path: '.github/workflows/ci.yml', content: 'x' })).toEqual({ ok: false });
    expect(questionOf(AskKind.ReadFile, { path: 'package.json' })).toEqual({ ok: true, args: { path: 'package.json' } });
  });

  it('refuses to read a secret', () => {
    expect(questionOf(AskKind.ReadFile, { path: '.env' })).toEqual({ ok: false });
    expect(questionOf(AskKind.ReadFile, { path: 'keys/id_rsa' })).toEqual({ ok: false });
  });
});

describe('agent token', () => {
  it('carries the question it was signed for', async () => {
    const verified = await verifyToken(await signToken(agent(), SECRET), SECRET, NOW);

    expect(verified).toEqual({ ok: true, claims: agent() });
  });

  it('is refused when the question is not one we know', async () => {
    const token = await signToken(agent({ ask: 'files' as AskKind }), SECRET);

    expect(await verifyToken(token, SECRET, NOW)).toEqual({ ok: false, fault: TokenFault.Claims });
  });
});

describe('agent rules', () => {
  it('give every question a level, a timeout and whether the host journals it', () => {
    expect(Object.keys(AGENT_RULES).sort()).toEqual([...ASK_KINDS].sort());
    Object.values(AGENT_RULES).forEach((rule) => expect(rule.timeoutMs).toBeGreaterThan(0));
  });

  it('let a write be undone and a read not', () => {
    expect(AGENT_RULES[AskKind.WriteFile]).toMatchObject({ level: Level.Write, journaled: true });
    expect(AGENT_RULES[AskKind.ReadFile]).toMatchObject({ level: Level.Read, journaled: false });
  });

  it('give a screenshot longer than a selection', () => {
    expect(AGENT_RULES[AskKind.Screenshot].timeoutMs).toBeGreaterThan(AGENT_RULES[AskKind.Selection].timeoutMs);
  });
});

describe('levelAllows', () => {
  it('lets a higher level do what a lower one does', () => {
    expect(levelAllows(Level.Write, Level.Read)).toBe(true);
    expect(levelAllows(Level.Write, Level.Write)).toBe(true);
    expect(levelAllows(Level.Admin, Level.Execute)).toBe(true);
  });

  it('refuses a lower level', () => {
    expect(levelAllows(Level.Read, Level.Write)).toBe(false);
    expect(levelAllows(Level.Execute, Level.Admin)).toBe(false);
  });

  it('recognises only known levels', () => {
    expect(isLevel('write')).toBe(true);
    expect(isLevel('root')).toBe(false);
  });
});

describe('agent token level', () => {
  it('carries the level it was granted', async () => {
    const verified = await verifyToken(await signToken(agent({ lvl: Level.Write }), SECRET), SECRET, NOW);

    expect(verified).toEqual({ ok: true, claims: agent({ lvl: Level.Write }) });
  });

  it('is refused when the level is not one we know', async () => {
    const token = await signToken(agent({ lvl: 'root' as Level }), SECRET);

    expect(await verifyToken(token, SECRET, NOW)).toEqual({ ok: false, fault: TokenFault.Claims });
  });
});
