import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const ORIGIN = 'https://cloud.feega.app';
const SOURCE = readFileSync(new URL('./preview-sw.js', import.meta.url), 'utf8');

function workerOf() {
  const listeners = [];
  const served = [];
  const imported = [];
  const self = { location: { origin: ORIGIN }, addEventListener: (type, fn) => listeners.push([type, fn]) };
  const handlePreview = (event, port, route) => {
    served.push({ port, route });
    return 'served';
  };
  runInNewContext(SOURCE, { self, URL, Response, importScripts: (path) => imported.push(path), handlePreview });

  function dispatch({ url, mode = 'no-cors', referrer = '', clientId = '', resultingClientId = '' }) {
    const event = {
      request: { url: `${ORIGIN}${url}`, mode, referrer: referrer && `${ORIGIN}${referrer}` },
      clientId,
      resultingClientId,
      answered: false,
      stopped: false,
      respondWith() {
        this.answered = true;
      },
      stopImmediatePropagation() {
        this.stopped = true;
      }
    };
    for (const [type, fn] of listeners) {
      if (type === 'fetch') {
        fn(event);
      }
    }
    return event;
  }

  return { dispatch, served, imported };
}

test('loads the Vivari worker after its own listener', () => {
  assert.deepEqual(workerOf().imported, ['/assets/sw.js']);
});

test('a root-relative image from a preview page goes to that preview', () => {
  const worker = workerOf();

  const event = worker.dispatch({ url: '/images/logo.png', referrer: '/preview/5173/about' });

  assert.ok(event.answered && event.stopped);
  assert.deepEqual(JSON.parse(JSON.stringify(worker.served)), [{ port: 5173, route: { full: '/preview/5173/images/logo.png', stripped: '/images/logo.png', kernel: null } }]);
});

test('the query string is kept', () => {
  const worker = workerOf();

  worker.dispatch({ url: '/favicon.svg?v=2', referrer: '/preview/4000/' });

  assert.equal(worker.served[0].route.full, '/preview/4000/favicon.svg?v=2');
});

test('a request whose referrer was stripped is routed by the frame that asked', () => {
  const worker = workerOf();
  worker.dispatch({ url: '/preview/5173/', mode: 'navigate', resultingClientId: 'frame-1' });

  worker.dispatch({ url: '/x.png', clientId: 'frame-1' });

  assert.equal(worker.served.at(-1).route.full, '/preview/5173/x.png');
});

const LEFT_TO_VIVARI = [
  ['a request already under the preview prefix', { url: '/preview/5173/x.png', referrer: '/preview/5173/' }],
  ['a request from the Feega page itself', { url: '/app.js', referrer: '/' }],
  ['a request from an unknown frame', { url: '/x.png', clientId: 'studio' }],
  ['a navigation', { url: '/about', mode: 'navigate', referrer: '/preview/5173/' }]
];

for (const [name, request] of LEFT_TO_VIVARI) {
  test(`${name} is left to Vivari`, () => {
    const worker = workerOf();

    const event = worker.dispatch(request);

    assert.equal(event.answered, false);
    assert.equal(event.stopped, false);
  });
}
