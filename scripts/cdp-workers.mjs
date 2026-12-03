import WebSocket from 'ws';

const INSTRUMENT = `(() => {
  const memories = new Set();
  self.__memories = memories;
  const remember = (instance) => {
    for (const value of Object.values(instance.exports)) {
      if (value instanceof WebAssembly.Memory) {
        memories.add(value);
      }
    }
  };
  const Native = WebAssembly.Memory;
  WebAssembly.Memory = class extends Native {
    constructor(descriptor) {
      super(descriptor);
      memories.add(this);
    }
  };
  const NativeInstance = WebAssembly.Instance;
  WebAssembly.Instance = class extends NativeInstance {
    constructor(module, imports) {
      super(module, imports);
      remember(this);
    }
  };
  for (const name of ['instantiate', 'instantiateStreaming']) {
    const native = WebAssembly[name].bind(WebAssembly);
    WebAssembly[name] = async (...args) => {
      const result = await native(...args);
      remember(result.instance ?? result);
      return result;
    };
  }
})()`;

const MB = 1024 * 1024;
const ANSWER_TIMEOUT_MS = 2000;

export async function watchWorkers(port) {
  const { webSocketDebuggerUrl } = await (await fetch(`http://localhost:${port}/json/version`)).json();
  const socket = new WebSocket(webSocketDebuggerUrl);
  await new Promise((resolve) => socket.once('open', resolve));

  let next = 0;
  const pending = new Map();
  const workers = new Map();

  const send = (method, params = {}, sessionId) =>
    new Promise((resolve) => {
      const id = ++next;
      pending.set(id, resolve);
      setTimeout(() => resolve({}), ANSWER_TIMEOUT_MS);
      socket.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
    });

  socket.on('message', async (raw) => {
    const message = JSON.parse(raw);
    if (message.id) {
      pending.get(message.id)?.(message.result ?? message.error);
      pending.delete(message.id);
      return;
    }
    if (message.method !== 'Target.attachedToTarget') {
      return;
    }

    const { sessionId, targetInfo } = message.params;
    if (targetInfo.type === 'page') {
      await send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: true, flatten: true }, sessionId);
      await send('Runtime.runIfWaitingForDebugger', {}, sessionId);
      return;
    }

    workers.set(sessionId, { type: targetInfo.type, url: targetInfo.url.split('/').pop() });
    await send('Runtime.enable', {}, sessionId);
    await send('Runtime.evaluate', { expression: INSTRUMENT }, sessionId);
    await send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: true, flatten: true }, sessionId);
    await send('Runtime.runIfWaitingForDebugger', {}, sessionId);
  });

  await send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: true, flatten: true });

  return {
    async sample() {
      const rows = [];
      for (const [sessionId, info] of workers) {
        const heap = await send('Runtime.getHeapUsage', {}, sessionId);
        const wasm = await send('Runtime.evaluate', { expression: 'self.__memories ? [...self.__memories].reduce((sum, m) => sum + m.buffer.byteLength, 0) : -1', returnByValue: true }, sessionId);
        rows.push({ ...info, heapMB: Math.round((heap.usedSize ?? 0) / MB), wasmMB: Math.round(((wasm.result?.value ?? 0) < 0 ? 0 : wasm.result.value) / MB) });
      }

      return rows;
    },
    close: () => socket.close()
  };
}
