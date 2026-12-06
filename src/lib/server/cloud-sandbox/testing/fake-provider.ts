import { NotRunning, RunState, type Command, type CreateSpec, type ProviderSession, type ProviderView, type RunResult, type SandboxProvider } from '../provider';

type Box = { state: RunState; deadlineMs: number | null; tags: Record<string, string>; policy: unknown; sessionSeq: number; files: Map<string, string | Uint8Array>; stage: string | null; app: string | null };

export type FakeProvider = SandboxProvider & {
  boxes: Map<string, Box>;
  calls: { op: string; name: string; args?: unknown }[];
  sessionList: Map<string, ProviderSession[]>;
  clock: { nowMs: number };
  setStage: (name: string, stage: string) => void;
  setApp: (name: string, output: string) => void;
  kill: (name: string) => void;
};

const view = (name: string, box: Box): ProviderView => ({ name, state: box.state, sessionId: `sess_${name}_${box.sessionSeq}`, deadlineMs: box.deadlineMs });

export function fakeProvider(nowMs = 1_000_000): FakeProvider {
  const boxes = new Map<string, Box>();
  const calls: FakeProvider['calls'] = [];
  const sessionList = new Map<string, ProviderSession[]>();
  const clock = { nowMs };

  const log = (op: string, name: string, args?: unknown) => calls.push({ op, name, args });

  const running = (name: string): Box => {
    const box = boxes.get(name);
    if (!box || box.state !== RunState.Running) {
      throw new NotRunning(name, box?.state ?? RunState.Missing);
    }

    return box;
  };

  return {
    boxes,
    calls,
    sessionList,
    clock,
    setStage: (name, stage) => void (boxes.get(name)!.stage = stage),
    setApp: (name, output) => void (boxes.get(name)!.app = output),
    kill: (name) => void (boxes.get(name)!.state = RunState.Stopped),

    async view(name) {
      log('view', name);
      const box = boxes.get(name);

      return box ? view(name, box) : { name, state: RunState.Missing, sessionId: null, deadlineMs: null };
    },

    async create(spec: CreateSpec) {
      log('create', spec.name, spec);
      if (boxes.has(spec.name)) {
        throw new Error(`A sandbox with the name '${spec.name}' already exists`);
      }
      const box: Box = { state: RunState.Running, deadlineMs: clock.nowMs + spec.timeoutMs, tags: spec.tags, policy: spec.networkPolicy, sessionSeq: 1, files: new Map(), stage: null, app: null };
      boxes.set(spec.name, box);

      return view(spec.name, box);
    },

    async wake(name) {
      log('wake', name);
      const box = boxes.get(name);
      if (!box) {
        return { name, state: RunState.Missing, sessionId: null, deadlineMs: null };
      }
      box.state = RunState.Running;
      box.sessionSeq += 1;
      box.deadlineMs = clock.nowMs + 300_000;

      return view(name, box);
    },

    async stop(name) {
      log('stop', name);
      const box = boxes.get(name);
      if (box?.state === RunState.Running) {
        box.state = RunState.Stopped;
      }
    },

    async remove(name) {
      log('remove', name);
      boxes.delete(name);
    },

    async extend(name, ms) {
      const box = running(name);
      log('extend', name, ms);
      box.deadlineMs = (box.deadlineMs ?? clock.nowMs) + ms;

      return view(name, box);
    },

    async retarget(name, policy) {
      log('retarget', name, policy);
      boxes.get(name)!.policy = policy;
    },

    async run(name, command: Command): Promise<RunResult> {
      const box = running(name);
      log('run', name, command);
      const script = command.args?.join(' ') ?? '';
      const stdout = script.includes('.feega-stage') || script.includes('feega.pid') ? box.stage : script.includes('app_state') ? box.app : null;

      return { exitCode: 0, stdout: stdout ?? '', stderr: '' };
    },

    async write(name, path, content) {
      const box = running(name);
      log('write', name, path);
      box.files.set(path, content);
    },

    async snapshotBytes(name) {
      log('snapshotBytes', name);

      return 1_000;
    },

    async sessions(name) {
      log('sessions', name);

      return sessionList.get(name) ?? [];
    },

    async tagged(tags) {
      log('tagged', JSON.stringify(tags));

      return [...boxes].filter(([, box]) => Object.entries(tags).every(([key, value]) => box.tags[key] === value)).map(([name]) => name);
    }
  };
}
