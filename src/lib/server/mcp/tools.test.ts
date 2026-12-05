import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { buildServer } from './tools';
import { ToolRefusal, type LivePort, type ProjectInfo, type ProjectsPort, type RepoPort } from './ports';

const MINE = 'org-mine';
const THEIRS = 'org-theirs';

const project = (over: Partial<ProjectInfo>): ProjectInfo => ({
  id: 'p1',
  orgId: MINE,
  name: 'Landing',
  repo: 'acme/landing',
  branch: 'main',
  lastEditedAt: '2026-12-03T10:00:00.000Z',
  lastEditedBy: 'Andrea',
  ...over
});

const MINE_PROJECT = project({});
const NO_REPO = project({ id: 'p2', name: 'Scratch', repo: null, branch: null });
const THEIRS_PROJECT = project({ id: 'p9', orgId: THEIRS, name: 'Secret' });

let projects: ProjectsPort;
let repo: RepoPort;
let live: LivePort;

const connect = async (orgIds = [MINE], editOrgIds = orgIds) => {
  const server = buildServer({ projects, repo, live }, { userId: 'u1', orgIds, editOrgIds });
  const [near, far] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: 'test', version: '0.0.0' });
  await Promise.all([server.connect(far), client.connect(near)]);

  return client;
};

const call = async (client: Client, name: string, args: Record<string, unknown> = {}) => {
  const result = (await client.callTool({ name, arguments: args })) as { isError?: boolean; content: { type: string; text?: string; data?: string; mimeType?: string }[] };

  return { error: Boolean(result.isError), text: result.content.map((part) => part.text ?? '').join(''), content: result.content };
};

beforeEach(() => {
  const all = [MINE_PROJECT, NO_REPO, THEIRS_PROJECT];
  projects = {
    list: vi.fn(async (orgIds: string[]) => all.filter((p) => orgIds.includes(p.orgId))),
    find: vi.fn(async (orgIds: string[], ref: string) => all.find((p) => orgIds.includes(p.orgId) && (p.id === ref || p.name.toLowerCase() === ref.toLowerCase())) ?? null),
    presence: vi.fn(async () => [{ name: 'Marco', surface: 'cloud' as const, device: null, since: '2026-12-03T10:05:00.000Z' }])
  };
  repo = {
    read: vi.fn(async () => 'export const a = 1;\nexport const b = 2;\n'),
    edit: vi.fn(async () => ({ commitUrl: 'https://github.com/acme/landing/commit/abc' }))
  };
  live = { ask: vi.fn(async () => null) };
});

describe('tool list', () => {
  it('exposes the seven tools', async () => {
    const { tools } = await (await connect()).listTools();

    expect(tools.map((tool) => tool.name).sort()).toEqual(['changes', 'edit_file', 'list_projects', 'project_activity', 'read_file', 'screenshot', 'selection']);
  });
});

describe('directory review', () => {
  const READ_ONLY = ['list_projects', 'project_activity', 'read_file', 'selection', 'changes', 'screenshot'];
  const NAMES_OTHER_TOOLS = /\b(call|run|use|then)\b[^.]*\b(list_projects|project_activity|read_file|edit_file|selection|changes|screenshot)\b/i;

  it('gives every tool a title', async () => {
    const { tools } = await (await connect()).listTools();

    for (const tool of tools) {
      expect(tool.annotations?.title, tool.name).toBeTruthy();
    }
  });

  it('marks every tool read-only or destructive, never both', async () => {
    const { tools } = await (await connect()).listTools();

    for (const tool of tools) {
      const { readOnlyHint, destructiveHint } = tool.annotations ?? {};
      expect(readOnlyHint === true || destructiveHint === true, tool.name).toBe(true);
      expect(readOnlyHint === true && destructiveHint === true, tool.name).toBe(false);
    }
  });

  it('marks read tools read-only and edit_file destructive', async () => {
    const { tools } = await (await connect()).listTools();
    const hint = (name: string) => tools.find((tool) => tool.name === name)?.annotations;

    for (const name of READ_ONLY) {
      expect(hint(name)?.readOnlyHint, name).toBe(true);
    }
    expect(hint('edit_file')).toMatchObject({ readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: true });
  });

  it('tells the client which tools reach outside Feega', async () => {
    const { tools } = await (await connect()).listTools();
    const open = tools.filter((tool) => tool.annotations?.openWorldHint).map((tool) => tool.name).sort();

    expect(open).toEqual(['edit_file', 'read_file']);
  });

  it('never tells Claude to call another tool', async () => {
    const { tools } = await (await connect()).listTools();

    for (const tool of tools) {
      expect(tool.description, tool.name).not.toMatch(NAMES_OTHER_TOOLS);
      expect(JSON.stringify(tool.inputSchema), tool.name).not.toMatch(NAMES_OTHER_TOOLS);
    }
  });
});

describe('list_projects', () => {
  it('lists only the projects of the caller orgs', async () => {
    const { text } = await call(await connect(), 'list_projects');

    expect(text).toContain('Landing');
    expect(text).toContain('Scratch');
    expect(text).not.toContain('Secret');
    expect(projects.list).toHaveBeenCalledWith([MINE]);
  });

  it('lists nothing for a caller with no org', async () => {
    const { text } = await call(await connect([]), 'list_projects');

    expect(JSON.parse(text)).toEqual([]);
  });
});

describe('project_activity', () => {
  it('reports who is on the project and the last edit', async () => {
    const { text } = await call(await connect(), 'project_activity', { project: 'Landing' });

    expect(JSON.parse(text)).toMatchObject({ project: 'Landing', lastEditedBy: 'Andrea', presence: [{ name: 'Marco', surface: 'cloud' }] });
  });

  it('does not find a project of another org', async () => {
    const result = await call(await connect(), 'project_activity', { project: 'Secret' });

    expect(result.error).toBe(true);
    expect(result.text).toContain('not found');
  });

  it('does not trust a port that leaks a foreign project', async () => {
    projects.find = vi.fn(async () => THEIRS_PROJECT);
    const result = await call(await connect(), 'project_activity', { project: 'Secret' });

    expect(result.error).toBe(true);
    expect(result.text).toContain('not found');
  });
});

describe('read_file', () => {
  it('reads from the project repo and branch', async () => {
    const { text, error } = await call(await connect(), 'read_file', { project: 'Landing', path: 'src/a.ts' });

    expect(error).toBe(false);
    expect(text).toContain('export const a = 1;');
    expect(repo.read).toHaveBeenCalledWith({ repo: 'acme/landing', branch: 'main', userId: 'u1' }, 'src/a.ts');
  });

  it('says clearly when the project has no GitHub repo', async () => {
    const result = await call(await connect(), 'read_file', { project: 'Scratch', path: 'a.ts' });

    expect(result.error).toBe(true);
    expect(result.text).toContain('no GitHub repo');
    expect(repo.read).not.toHaveBeenCalled();
  });

  it('relays the refusal when Feega cannot reach the repo', async () => {
    repo.read = vi.fn(async () => {
      throw new ToolRefusal('Feega cannot reach acme/landing. Install the Feega GitHub App on it.');
    });
    const result = await call(await connect(), 'read_file', { project: 'Landing', path: 'a.ts' });

    expect(result.error).toBe(true);
    expect(result.text).toContain('Install the Feega GitHub App');
  });

  it('refuses a project of another org', async () => {
    const result = await call(await connect(), 'read_file', { project: 'Secret', path: 'a.ts' });

    expect(result.error).toBe(true);
    expect(repo.read).not.toHaveBeenCalled();
  });
});

describe('edit_file', () => {
  it('commits the new content with the Feega MCP message', async () => {
    const { text, error } = await call(await connect(), 'edit_file', { project: 'Landing', path: 'src/a.ts', content: 'new', summary: 'Rename a' });

    expect(error).toBe(false);
    expect(text).toContain('https://github.com/acme/landing/commit/abc');
    expect(repo.edit).toHaveBeenCalledWith({ repo: 'acme/landing', branch: 'main', userId: 'u1' }, { path: 'src/a.ts', content: 'new', message: 'Edit via Feega MCP: Rename a' });
  });

  it('replaces one exact snippet', async () => {
    await call(await connect(), 'edit_file', { project: 'Landing', path: 'src/a.ts', old_text: 'a = 1', new_text: 'a = 5', summary: 'Bump a' });

    expect(repo.edit).toHaveBeenCalledWith(expect.anything(), { path: 'src/a.ts', content: 'export const a = 5;\nexport const b = 2;\n', message: 'Edit via Feega MCP: Bump a' });
  });

  it('refuses a snippet that is not in the file', async () => {
    const result = await call(await connect(), 'edit_file', { project: 'Landing', path: 'src/a.ts', old_text: 'zzz', new_text: 'a', summary: 's' });

    expect(result.error).toBe(true);
    expect(repo.edit).not.toHaveBeenCalled();
  });

  it('refuses a snippet that appears twice', async () => {
    repo.read = vi.fn(async () => 'x x');
    const result = await call(await connect(), 'edit_file', { project: 'Landing', path: 'a.ts', old_text: 'x', new_text: 'y', summary: 's' });

    expect(result.error).toBe(true);
    expect(result.text).toContain('more than once');
    expect(repo.edit).not.toHaveBeenCalled();
  });

  it('needs either content or a snippet', async () => {
    const result = await call(await connect(), 'edit_file', { project: 'Landing', path: 'a.ts', summary: 's' });

    expect(result.error).toBe(true);
    expect(repo.edit).not.toHaveBeenCalled();
  });

  it('refuses when the project has no repo', async () => {
    const result = await call(await connect(), 'edit_file', { project: 'Scratch', path: 'a.ts', content: 'x', summary: 's' });

    expect(result.error).toBe(true);
    expect(result.text).toContain('no GitHub repo');
  });

  it('relays the refusal when Feega cannot write to the repo', async () => {
    repo.edit = vi.fn(async () => {
      throw new ToolRefusal('Feega cannot reach acme/landing. Install the Feega GitHub App on it.');
    });
    const result = await call(await connect(), 'edit_file', { project: 'Landing', path: 'a.ts', content: 'x', summary: 's' });

    expect(result.error).toBe(true);
    expect(result.text).toContain('Install the Feega GitHub App');
  });

  it('never edits a project of another org', async () => {
    const result = await call(await connect(), 'edit_file', { project: 'Secret', path: 'a.ts', content: 'x', summary: 's' });

    expect(result.error).toBe(true);
    expect(repo.edit).not.toHaveBeenCalled();
  });
});

describe('write access', () => {
  it('refuses edit_file to a member who can only view', async () => {
    const result = await call(await connect([MINE], []), 'edit_file', { project: 'Landing', path: 'src/a.ts', content: 'x', summary: 's' });

    expect(result.error).toBe(true);
    expect(result.text).toContain('permission');
    expect(repo.edit).not.toHaveBeenCalled();
  });

  it('still lets a viewer read', async () => {
    const result = await call(await connect([MINE], []), 'read_file', { project: 'Landing', path: 'src/a.ts' });

    expect(result.error).toBe(false);
  });

  it.each(['package.json', '.github/workflows/ci.yml', '.vscode/tasks.json', '.husky/pre-commit', '.npmrc', '.env', '.ENV.local', 'apps/web/package.json', '.GitHub/workflows/x.yml', 'src/../.npmrc', '.env ', '.env::$DATA', 'a\\.github\\x.yml'])('refuses to write %s', async (path) => {
    const result = await call(await connect(), 'edit_file', { project: 'Landing', path, content: 'x', summary: 's' });

    expect(result.error).toBe(true);
    expect(result.text).toContain('Feega does not write');
    expect(repo.edit).not.toHaveBeenCalled();
  });

  it('writes an ordinary source file', async () => {
    const result = await call(await connect(), 'edit_file', { project: 'Landing', path: 'src/lib/Card.svelte', content: 'x', summary: 's' });

    expect(result.error).toBe(false);
  });

  it.each(['.env', 'config/.env.production', 'keys/id_rsa', 'cert.pem', '.git/config'])('refuses to read %s', async (path) => {
    const result = await call(await connect(), 'read_file', { project: 'Landing', path });

    expect(result.error).toBe(true);
    expect(repo.read).not.toHaveBeenCalled();
  });
});

describe('live tools', () => {
  const NO_SESSION = 'Nothing is open to ask';
  const answering = (answer: { text: string | null; png: string | null }) => (live.ask = vi.fn(async () => answer));

  it.each(['selection', 'changes', 'screenshot'])('%s says nothing is open when no surface can answer', async (name) => {
    const result = await call(await connect(), name, { project: 'Landing' });

    expect(result.error).toBe(false);
    expect(result.text).toContain(NO_SESSION);
    expect(result.text).toContain('Live link');
    expect(result.text).toContain('browser');
  });

  it('selection returns what is selected, asking for the selection of that project', async () => {
    answering({ text: 'src/Card.svelte:9:2', png: null });

    expect((await call(await connect(), 'selection', { project: 'Landing' })).text).toContain('src/Card.svelte:9:2');
    expect(live.ask).toHaveBeenCalledWith(MINE_PROJECT, { userId: 'u1', orgIds: [MINE], editOrgIds: [MINE] }, 'selection');
  });

  it('selection says so when nothing is selected', async () => {
    answering({ text: null, png: null });

    expect((await call(await connect(), 'selection', { project: 'Landing' })).text).toContain('Nothing is selected');
  });

  it('changes returns the rows of the Changes tab', async () => {
    answering({ text: '[{"at":"src/Card.svelte:9:2","prop":"color","value":"red"}]', png: null });

    const result = await call(await connect(), 'changes', { project: 'Landing' });

    expect(result.text).toContain('src/Card.svelte:9:2');
    expect(live.ask).toHaveBeenCalledWith(MINE_PROJECT, expect.anything(), 'changes');
  });

  it('changes says there are none', async () => {
    answering({ text: null, png: null });

    expect((await call(await connect(), 'changes', { project: 'Landing' })).text).toContain('no unsaved changes');
  });

  it('screenshot returns an image', async () => {
    answering({ text: null, png: 'AAAA' });

    const { content } = await call(await connect(), 'screenshot', { project: 'Landing' });

    expect(content[0]).toMatchObject({ type: 'image', mimeType: 'image/png', data: 'AAAA' });
  });

  it('screenshot says so when the host sent no picture', async () => {
    answering({ text: null, png: null });

    expect((await call(await connect(), 'screenshot', { project: 'Landing' })).text).toContain('did not return a screenshot');
  });

  it('relays the refusal when no surface could answer', async () => {
    live.ask = vi.fn(async () => {
      throw new ToolRefusal('Feega could not get an answer. cloud: closed.');
    });

    const result = await call(await connect(), 'selection', { project: 'Landing' });

    expect(result.error).toBe(true);
    expect(result.text).toContain('could not get an answer');
  });

  it('never asks about a project of another org', async () => {
    const result = await call(await connect(), 'selection', { project: 'Secret' });

    expect(result.error).toBe(true);
    expect(live.ask).not.toHaveBeenCalled();
  });
});
