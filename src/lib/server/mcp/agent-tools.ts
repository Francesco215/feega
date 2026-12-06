import type { ToolAnnotations } from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';
import { AskKind, Level, ROOT_PATH, SUMMARY_MAX_CHARS, SayKind, levelAllows, type AskArgs } from '../../../../packages/share-protocol/src/ask';
import { Access } from '../../../../packages/share-protocol/src/file-path';
import { AuditResult, ToolRefusal, type Caller, type Landed, type McpPorts, type ProjectInfo } from './ports';
import { MAX_READ_CHARS, READS_FEEGA, WRITES_FEEGA, json, mustEdit, pathOf, projectField, projectOf, replaced, text, type Outcome, type Tool } from './tool-kit';
import { wake } from './wake';

type Context = { ports: McpPorts; caller: Caller; project: ProjectInfo };

type ProjectTool = {
  name: string;
  title: string;
  description: string;
  hints: ToolAnnotations;
  level: Level;
  input: z.ZodRawShape;
  act: (context: Context, input: any) => Promise<Outcome>;
};

const DEFAULT_GRANT = Level.Write;
const UNKNOWN_CLIENT = 'unknown';
const MS_PER_S = 1000;
const SAID_PREVIEW_CHARS = 200;
const NO_SESSION = 'The project is not open. Call feega_open first, then try again.';
const NEEDS_SNIPPET = 'Pass either content (the whole new file) or old_text and new_text (one exact snippet to replace).';

type Redaction = (value: unknown) => unknown;

const sizeOf: Redaction = (value) => `${String(value).length} characters`;

const preview: Redaction = (value) => String(value).slice(0, SAID_PREVIEW_CHARS);

const REDACTED_ARGS: Record<string, Redaction> = { content: sizeOf, old_text: sizeOf, new_text: sizeOf, text: preview };

const redacted = (input: Record<string, unknown>): Record<string, unknown> => Object.fromEntries(Object.entries(input).map(([key, value]) => [key, REDACTED_ARGS[key]?.(value) ?? value]));

const NOT_ALLOWED: Record<Level, string> = {
  [Level.Read]: 'read the project',
  [Level.Write]: 'change the project',
  [Level.Execute]: 'run commands',
  [Level.Admin]: 'administer the project'
};

function allowed({ grant = DEFAULT_GRANT }: Caller, level: Level): void {
  if (!levelAllows(grant, level)) {
    throw new ToolRefusal(`This connection is not allowed to ${NOT_ALLOWED[level]}. Remove the Feega connector in Claude and add it again to grant access.`);
  }
}

async function ask({ ports, caller, project }: Context, kind: AskKind, args?: AskArgs): Promise<Landed> {
  const answer = await ports.live.ask(project, caller, kind, args);
  if (!answer) {
    throw new ToolRefusal(NO_SESSION);
  }
  if (answer.error) {
    throw new ToolRefusal(answer.error);
  }

  return answer;
}

const resultOf = (error: unknown): AuditResult => (error instanceof ToolRefusal ? AuditResult.Refused : AuditResult.Failed);

const reasonOf = (error: unknown): string => (error instanceof Error ? error.message : String(error));

async function noted({ ports, caller }: Pick<Context, 'ports' | 'caller'>, project: ProjectInfo, tool: string, input: Record<string, unknown>, started: number, outcome: { result: AuditResult; detail: string }): Promise<void> {
  try {
    await ports.audit.record({ orgId: project.orgId, userId: caller.userId, client: caller.client ?? UNKNOWN_CLIENT, projectId: project.id, tool, args: redacted(input), durationMs: ports.clock.now() - started, ...outcome });
  } catch {
    return;
  }
}

function projectTool(def: ProjectTool): Tool {
  const { act, level, input: shape, ...rest } = def;

  return {
    ...rest,
    input: { project: projectField, ...shape },
    run: async (ports, caller, input) => {
      const started = ports.clock.now();
      const project = await projectOf(ports, caller, input.project);

      try {
        allowed(caller, level);
        if (level !== Level.Read) {
          mustEdit(caller, project);
        }
        const out = await act({ ports, caller, project }, input);
        await noted({ ports, caller }, project, def.name, input, started, { result: AuditResult.Ok, detail: '' });

        return out;
      } catch (error) {
        await noted({ ports, caller }, project, def.name, input, started, { result: resultOf(error), detail: reasonOf(error) });
        throw error;
      }
    }
  };
}

const waitedText = (waitedMs: number) => (waitedMs < MS_PER_S ? 'it was already awake' : `woke in ${Math.round(waitedMs / MS_PER_S)} s`);

const pausedText = (paused: string | null) => (paused ? ` To make room Feega paused ${paused}, and told the user.` : '');

const READY_TEXT = (name: string, woke: { waitedMs: number; paused: string | null }) =>
  `${name} is ready (${waitedText(woke.waitedMs)}).${pausedText(woke.paused)} Next: tell the user what you are about to do with feega_say (kind note), then use feega_search or feega_list_files to find the code.`;

const STILL_WAKING = (name: string) => `${name} is still waking. Call feega_open again to keep waiting.`;

const PROJECTS: Tool = {
  name: 'feega_projects',
  title: 'List Feega projects',
  hints: READS_FEEGA,
  description: "Lists the user's Feega projects with their repo and last edit. Call it when the user names a project loosely or you do not know its exact name, then call feega_open with the name.",
  input: {},
  run: async ({ projects }, { orgIds }) => {
    const all = orgIds.length ? await projects.list(orgIds) : [];

    return json(all.map(({ id, name, repo, branch, lastEditedAt, lastEditedBy }) => ({ id, name, repo, branch, lastEditedAt, lastEditedBy })));
  }
};

const OPEN: ProjectTool = {
  name: 'feega_open',
  title: 'Open the project',
  hints: WRITES_FEEGA,
  level: Level.Write,
  description:
    'Wakes the project\'s Cloud sandbox and waits until it is ready, up to 90 seconds. Call this FIRST for any task on a project, before every other feega_ tool: a sleeping project answers nothing. If it says the project is still waking, call it again. When it is ready, tell the user your plan with feega_say.',
  input: {},
  act: async ({ ports, caller, project }) => {
    const woke = await wake(ports, project, caller);

    return text(woke.ready ? READY_TEXT(project.name, woke) : STILL_WAKING(project.name));
  }
};

const LIST_FILES: ProjectTool = {
  name: 'feega_list_files',
  title: 'List files',
  hints: READS_FEEGA,
  level: Level.Read,
  description: 'Lists the files of the project, or of one folder. Use it to see where things live before you read. Call feega_open first so the project is awake.',
  input: { path: z.string().optional().describe('A folder inside the project, e.g. src/routes. Leave it out for the whole project.') },
  act: async (context, { path }) => text((await ask(context, AskKind.ListFiles, { path: path === undefined ? ROOT_PATH : pathOf(path, Access.Read) })).text ?? '')
};

const SEARCH: ProjectTool = {
  name: 'feega_search',
  title: 'Search the code',
  hints: READS_FEEGA,
  level: Level.Read,
  description: 'Searches the text of the project files, ignoring case, and returns up to 50 hits as path:line: text. Prefer it to reading many files: search a few words of what the user mentions, such as the headline. Call feega_open first so the project is awake.',
  input: { query: z.string().min(1).describe('The text to look for'), path: z.string().optional().describe('Only look inside this folder') },
  act: async (context, { query, path }) => text((await ask(context, AskKind.SearchFiles, { path: path === undefined ? ROOT_PATH : pathOf(path, Access.Read), query })).text ?? '')
};

const READ_FILE: ProjectTool = {
  name: 'feega_read_file',
  title: 'Read a file',
  hints: READS_FEEGA,
  level: Level.Read,
  description: 'Reads one file as it is right now in the user\'s editor, including edits not yet committed. Read a file before you edit it. Call feega_open first so the project is awake.',
  input: { path: z.string().describe('Path inside the project, e.g. src/routes/+page.svelte') },
  act: async (context, { path }) => {
    const content = (await ask(context, AskKind.ReadFile, { path: pathOf(path, Access.Read) })).text ?? '';

    return text(content.length > MAX_READ_CHARS ? `${content.slice(0, MAX_READ_CHARS)}\n[truncated]` : content);
  }
};

async function contentOf(context: Context, path: string, input: { content?: string; old_text?: string; new_text?: string }): Promise<string> {
  if (input.content !== undefined) {
    return input.content;
  }
  if (input.old_text === undefined || input.new_text === undefined) {
    throw new ToolRefusal(NEEDS_SNIPPET);
  }

  return replaced((await ask(context, AskKind.ReadFile, { path })).text ?? '', input.old_text, input.new_text);
}

const EDIT_FILE: ProjectTool = {
  name: 'feega_edit_file',
  title: 'Edit a file',
  hints: WRITES_FEEGA,
  level: Level.Write,
  description:
    "Edits one file through the Feega host: the change shows live in the user's editor and lands in its undo history, so the user can undo it. Pass old_text and new_text for one small replacement (old_text must appear exactly once), or content for a whole new file. Always pass summary, one short line the user reads. It returns a step number: pass it to feega_undo to revert. If the user changed the file after you read it, the edit is refused: read it again. Call feega_open first so the project is awake.",
  input: {
    path: z.string(),
    summary: z.string().min(1).max(SUMMARY_MAX_CHARS).describe('One line: what changed and why, e.g. Shorten the hero headline'),
    content: z.string().optional().describe('The whole new file'),
    old_text: z.string().optional().describe('An exact snippet that appears once in the file'),
    new_text: z.string().optional().describe('What replaces old_text')
  },
  act: async (context, input) => {
    const path = pathOf(input.path, Access.Write);
    const content = await contentOf(context, path, input);
    const landed = await ask(context, AskKind.WriteFile, { path, content, summary: input.summary });

    return text(`${path}: ${landed.text}. It is live in the user's editor. To revert it, call feega_undo with the step number.`);
  }
};

const SCREENSHOT: ProjectTool = {
  name: 'feega_screenshot',
  title: 'Screenshot of the preview',
  hints: READS_FEEGA,
  level: Level.Read,
  description: 'A screenshot of the live preview the user sees. Use it after an edit to check the result. Call feega_open first so the project is awake.',
  input: {},
  act: async (context) => {
    const { png } = await ask(context, AskKind.Screenshot);
    if (!png) {
      throw new ToolRefusal('The editor did not return a screenshot. The preview may be hidden; try again in a moment.');
    }

    return [{ type: 'image', data: png, mimeType: 'image/png' }];
  }
};

const UNDO: ProjectTool = {
  name: 'feega_undo',
  title: 'Undo an edit',
  hints: WRITES_FEEGA,
  level: Level.Write,
  description: "Reverts one of your edits by its step number (from feega_edit_file) through the editor's undo history. If the user changed that file since, it is refused and nothing of theirs is overwritten. Call feega_open first so the project is awake.",
  input: { step: z.number().int().min(0).describe('The step number feega_edit_file returned') },
  act: async (context, { step }) => text(`Step ${step}: ${(await ask(context, AskKind.Undo, { path: ROOT_PATH, id: step })).text}.`)
};

const SAY: ProjectTool = {
  name: 'feega_say',
  title: 'Message the user in Feega',
  hints: WRITES_FEEGA,
  level: Level.Write,
  description:
    'Shows a message to the user in the Feega editor, where they watch you work. Call it with kind note at the start of a task, with kind question when you need an answer (the user answers in this chat, not in Feega), and with kind done at the end with a short summary. One or two sentences, plain text with light markdown. Do not repeat what the step list already shows. Call feega_open first so the project is awake.',
  input: { text: z.string().min(1).describe('The message, one or two sentences'), kind: z.nativeEnum(SayKind).describe('note, question or done') },
  act: async (context, input) => {
    await ask(context, AskKind.Say, { path: ROOT_PATH, text: input.text, say: input.kind });

    return text('Shown to the user.');
  }
};

export const AGENT_TOOLS: Tool[] = [PROJECTS, ...[OPEN, LIST_FILES, SEARCH, READ_FILE, EDIT_FILE, SCREENSHOT, UNDO, SAY].map(projectTool)];
