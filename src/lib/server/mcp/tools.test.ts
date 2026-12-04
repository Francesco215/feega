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

const connect = async (orgIds = [MINE]) => {
  const server = buildServer({ projects, repo, live }, { userId: 'u1', orgIds });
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
  live = {
    sessionOf: vi.fn(async () => null),
    selection: vi.fn(async () => 'src/Card.svelte:9:2'),
    changes: vi.fn(async () => ['src/Card.svelte']),
    screenshot: vi.fn(async () => ({ mimeType: 'image/png', data: 'AAAA' }))
  };
});

describe('tool list', () => {
  it('exposes the seven tools', async () => {
    const { tools } = await (await connect()).listTools();

    expect(tools.map((tool) => tool.name).sort()).toEqual(['changes', 'edit_file', 'list_projects', 'project_activity', 'read_file', 'screenshot', 'selection']);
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

describe('live tools', () => {
  const NO_SESSION = 'No open session: open the project in Feega or start a Live link';

  it.each(['selection', 'changes', 'screenshot'])('%s says there is no open session', async (name) => {
    const result = await call(await connect(), name, { project: 'Landing' });

    expect(result.error).toBe(false);
    expect(result.text).toContain(NO_SESSION);
  });

  describe('with a live session', () => {
    beforeEach(() => {
      live.sessionOf = vi.fn(async () => ({ id: 'sid1', hostName: 'Andrea' }));
    });

    it('selection returns what is selected', async () => {
      expect((await call(await connect(), 'selection', { project: 'Landing' })).text).toContain('src/Card.svelte:9:2');
    });

    it('changes returns the changed files', async () => {
      expect((await call(await connect(), 'changes', { project: 'Landing' })).text).toContain('src/Card.svelte');
    });

    it('screenshot returns an image', async () => {
      const { content } = await call(await connect(), 'screenshot', { project: 'Landing' });

      expect(content[0]).toMatchObject({ type: 'image', mimeType: 'image/png', data: 'AAAA' });
    });

    it('says so when the host does not share a selection', async () => {
      live.selection = vi.fn(async () => null);

      expect((await call(await connect(), 'selection', { project: 'Landing' })).text).toContain('Nothing is selected');
    });
  });

  it('never opens the session of a project of another org', async () => {
    const result = await call(await connect(), 'selection', { project: 'Secret' });

    expect(result.error).toBe(true);
    expect(live.sessionOf).not.toHaveBeenCalled();
  });
});
