import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { ToolAnnotations } from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';
import { AskKind, type Answered } from '../../../../packages/share-protocol/src/ask';
import { Access, pathRefusal } from './path-guard';
import { ToolRefusal, type Caller, type McpPorts, type ProjectInfo, type RepoTarget } from './ports';

type Part = { type: 'text'; text: string } | { type: 'image'; data: string; mimeType: string };

type Outcome = Part[];

type Tool = {
  name: string;
  title: string;
  description: string;
  hints: ToolAnnotations;
  input: z.ZodRawShape;
  run: (ports: McpPorts, caller: Caller, input: any) => Promise<Outcome>;
};

const COMMIT_PREFIX = 'Edit via Feega MCP: ';
const NO_SESSION = 'Nothing is open to ask. Open the project in Feega locally and start a Live link, or open it in the browser editor at oh.feega.app, then ask again.';
const NO_SELECTION = 'Nothing is selected in the open session.';
const NO_CHANGES = 'The open session has no unsaved changes.';
const NO_SHOT = 'The open session did not return a screenshot. Make sure the preview is visible.';
const MAX_FILE_CHARS = 200_000;

const READS_FEEGA: ToolAnnotations = { readOnlyHint: true, idempotentHint: true, openWorldHint: false };
const READS_GITHUB: ToolAnnotations = { readOnlyHint: true, idempotentHint: true, openWorldHint: true };
const WRITES_GITHUB: ToolAnnotations = { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: true };

const projectField = z.string().describe('Project name or id');

const text = (value: string): Outcome => [{ type: 'text', text: value }];

const json = (value: unknown): Outcome => text(JSON.stringify(value, null, 2));

function guarded(path: string, access: Access): void {
  const refusal = pathRefusal(path, access);
  if (refusal) {
    throw new ToolRefusal(refusal);
  }
}

function mustEdit({ editOrgIds }: Caller, { orgId }: ProjectInfo): void {
  if (!editOrgIds.includes(orgId)) {
    throw new ToolRefusal('You do not have permission to edit this project. Ask a team owner or admin for the member role.');
  }
}

async function projectOf({ projects }: McpPorts, { orgIds }: Caller, ref: string): Promise<ProjectInfo> {
  const found = orgIds.length ? await projects.find(orgIds, ref) : null;
  if (!found || !orgIds.includes(found.orgId)) {
    throw new ToolRefusal(`Project "${ref}" not found in your teams.`);
  }

  return found;
}

function targetOf({ repo, branch }: ProjectInfo, { userId }: Caller): RepoTarget {
  if (!repo) {
    throw new ToolRefusal('This project has no GitHub repo. Push it to GitHub from Feega first.');
  }

  return { repo, branch: branch ?? 'main', userId };
}

function replaced(source: string, oldText: string, newText: string): string {
  const first = source.indexOf(oldText);
  if (first < 0) {
    throw new ToolRefusal('old_text was not found in the file. Read the file again and copy the snippet exactly.');
  }
  if (source.indexOf(oldText, first + 1) >= 0) {
    throw new ToolRefusal('old_text appears more than once. Include more surrounding lines so it is unique.');
  }

  return source.slice(0, first) + newText + source.slice(first + oldText.length);
}

async function contentOf(ports: McpPorts, target: RepoTarget, input: { path: string; content?: string; old_text?: string; new_text?: string }): Promise<string> {
  if (input.content !== undefined) {
    return input.content;
  }
  if (input.old_text === undefined || input.new_text === undefined) {
    throw new ToolRefusal('Pass either content (the whole new file) or old_text and new_text (one exact snippet to replace).');
  }

  return replaced(await ports.repo.read(target, input.path), input.old_text, input.new_text);
}

async function askLive(ports: McpPorts, caller: Caller, ref: string, kind: AskKind): Promise<Answered | null> {
  const project = await projectOf(ports, caller, ref);

  return ports.live.ask(project, caller, kind);
}

const TOOLS: Tool[] = [
  {
    name: 'list_projects',
    title: 'List projects',
    hints: READS_FEEGA,
    description: "List the projects of the caller's Feega teams, with repo, branch and last edit.",
    input: {},
    run: async ({ projects }, { orgIds }) => json(orgIds.length ? await projects.list(orgIds) : [])
  },
  {
    name: 'project_activity',
    title: 'Project activity',
    hints: READS_FEEGA,
    description: 'Who is working on a project right now, and who edited it last.',
    input: { project: projectField },
    run: async (ports, caller, { project }) => {
      const found = await projectOf(ports, caller, project);
      const presence = await ports.projects.presence(found);

      return json({ project: found.name, lastEditedAt: found.lastEditedAt, lastEditedBy: found.lastEditedBy, presence });
    }
  },
  {
    name: 'read_file',
    title: 'Read file',
    hints: READS_GITHUB,
    description: "Read a text file from the project's GitHub repo, on the project's branch.",
    input: { project: projectField, path: z.string().describe('Path inside the repo, e.g. src/App.svelte') },
    run: async (ports, caller, { project, path }) => {
      guarded(path, Access.Read);
      const target = targetOf(await projectOf(ports, caller, project), caller);
      const content = await ports.repo.read(target, path);

      return text(content.length > MAX_FILE_CHARS ? `${content.slice(0, MAX_FILE_CHARS)}\n[truncated]` : content);
    }
  },
  {
    name: 'edit_file',
    title: 'Edit file',
    hints: WRITES_GITHUB,
    description: `Commit a change to a file on the project's branch. Pass the whole new content, or old_text and new_text for one exact snippet. The commit message is "${COMMIT_PREFIX}<summary>".`,
    input: {
      project: projectField,
      path: z.string(),
      summary: z.string().describe('One line: what changed and why'),
      content: z.string().optional().describe('The whole new file'),
      old_text: z.string().optional().describe('An exact snippet that appears once in the file'),
      new_text: z.string().optional().describe('What replaces old_text')
    },
    run: async (ports, caller, input) => {
      guarded(input.path, Access.Write);
      const found = await projectOf(ports, caller, input.project);
      mustEdit(caller, found);
      const target = targetOf(found, caller);
      const content = await contentOf(ports, target, input);
      const { commitUrl } = await ports.repo.edit(target, { path: input.path, content, message: `${COMMIT_PREFIX}${input.summary}` });

      return text(`Committed to ${target.repo}@${target.branch}: ${commitUrl}`);
    }
  },
  {
    name: 'selection',
    title: 'Current selection',
    hints: READS_FEEGA,
    description: 'The element selected right now in an open Feega session of the project (Live link or browser editor): source file and line, element and styles.',
    input: { project: projectField },
    run: async (ports, caller, { project }) => {
      const answer = await askLive(ports, caller, project, AskKind.Selection);

      return text(answer ? (answer.text ?? NO_SELECTION) : NO_SESSION);
    }
  },
  {
    name: 'changes',
    title: 'Session changes',
    hints: READS_FEEGA,
    description: 'The edits made so far in an open Feega session of the project: what changed, where, and by whom. The same rows as the Changes tab of the editor.',
    input: { project: projectField },
    run: async (ports, caller, { project }) => {
      const answer = await askLive(ports, caller, project, AskKind.Changes);

      return text(answer ? (answer.text ?? NO_CHANGES) : NO_SESSION);
    }
  },
  {
    name: 'screenshot',
    title: 'Preview screenshot',
    hints: READS_FEEGA,
    description: 'A screenshot of the preview in an open Feega session of the project.',
    input: { project: projectField },
    run: async (ports, caller, { project }) => {
      const answer = await askLive(ports, caller, project, AskKind.Screenshot);
      if (!answer) {
        return text(NO_SESSION);
      }

      return answer.png ? [{ type: 'image', data: answer.png, mimeType: 'image/png' }] : text(NO_SHOT);
    }
  }
];

const isRefusal = (error: unknown): error is Error => error instanceof ToolRefusal;

export function buildServer(ports: McpPorts, caller: Caller): McpServer {
  const server = new McpServer({ name: 'feega', version: '1.0.0' });

  for (const tool of TOOLS) {
    server.registerTool(tool.name, { title: tool.title, description: tool.description, inputSchema: tool.input, annotations: { title: tool.title, ...tool.hints } }, async (input: unknown) => {
      try {
        return { content: await tool.run(ports, caller, input) };
      } catch (error) {
        if (!isRefusal(error)) {
          throw error;
        }

        return { isError: true, content: text(error.message) };
      }
    });
  }

  return server;
}
