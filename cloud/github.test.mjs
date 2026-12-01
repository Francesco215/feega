import { test } from 'node:test';
import assert from 'node:assert/strict';
import { authorizeUrl, github, tokenOf } from './github.mjs';

function recorder(answers) {
  const calls = [];
  const send = async (url, init = {}) => {
    const call = { url: String(url), method: init.method ?? 'GET', headers: init.headers ?? {}, body: init.body ? JSON.parse(init.body) : undefined };
    calls.push(call);
    const answer = answers.filter(([pattern]) => `${call.method} ${call.url}`.includes(pattern)).sort(([a], [b]) => b.length - a.length)[0];
    if (!answer) {
      return new Response('missing', { status: 404 });
    }

    const body = typeof answer[1] === 'function' ? answer[1](call) : answer[1];
    return body instanceof Uint8Array ? new Response(body) : Response.json(body);
  };

  return { calls, send };
}

test('the authorize URL asks for the repo scope and comes back to the callback', () => {
  const url = new URL(authorizeUrl({ clientId: 'abc', state: 's1', redirect: 'http://localhost:4710/auth/github/callback' }));

  assert.equal(url.origin + url.pathname, 'https://github.com/login/oauth/authorize');
  assert.equal(url.searchParams.get('client_id'), 'abc');
  assert.equal(url.searchParams.get('scope'), 'repo');
  assert.equal(url.searchParams.get('state'), 's1');
  assert.equal(url.searchParams.get('redirect_uri'), 'http://localhost:4710/auth/github/callback');
});

test('the code is exchanged for a token with the client secret', async () => {
  const { calls, send } = recorder([['POST https://github.com/login/oauth/access_token', { access_token: 'gho_1' }]]);

  assert.equal(await tokenOf({ clientId: 'abc', secret: 'shh', code: 'c1', send }), 'gho_1');
  assert.deepEqual(calls[0].body, { client_id: 'abc', client_secret: 'shh', code: 'c1' });
  assert.equal(calls[0].headers.accept, 'application/json');
});

test('a refused code is an error, not a token', async () => {
  const { send } = recorder([['access_token', { error: 'bad_verification_code' }]]);

  await assert.rejects(tokenOf({ clientId: 'abc', secret: 'shh', code: 'c1', send }), /bad_verification_code/);
});

test('the user and their repos, private included, are read with the token', async () => {
  const { calls, send } = recorder([
    ['/user/repos', [{ full_name: 'ada/secret', private: true, default_branch: 'main', pushed_at: '2026-11-30' }]],
    ['/user', { login: 'ada', avatar_url: 'https://a/ada.png' }]
  ]);
  const hub = github('gho_1', send);

  assert.deepEqual(await hub.user(), { login: 'ada', avatar: 'https://a/ada.png' });
  assert.deepEqual(await hub.repos(), [{ name: 'ada/secret', private: true, branch: 'main' }]);
  assert.ok(calls.every((c) => c.headers.authorization === 'Bearer gho_1'));
  assert.match(calls[1].url, /affiliation=owner,collaborator,organization_member/);
});

test('a private tarball is fetched through the API with the token', async () => {
  const { calls, send } = recorder([['/repos/ada/secret/tarball/main', new Uint8Array([1, 2, 3])]]);

  assert.deepEqual([...(await github('gho_1', send).tarball('ada/secret', 'main'))], [1, 2, 3]);
  assert.equal(calls[0].headers.authorization, 'Bearer gho_1');
});

test('a pull request commits the changed files on a feega branch from the base commit', async () => {
  const { calls, send } = recorder([
    ['GET https://api.github.com/repos/ada/site', { default_branch: 'main' }],
    ['GET https://api.github.com/repos/ada/site/git/commits/c0', { tree: { sha: 't0' } }],
    ['POST https://api.github.com/repos/ada/site/git/blobs', (call) => ({ sha: `blob-${call.body.content}` })],
    ['POST https://api.github.com/repos/ada/site/git/trees', { sha: 't1' }],
    ['POST https://api.github.com/repos/ada/site/git/commits', { sha: 'c1' }],
    ['POST https://api.github.com/repos/ada/site/git/refs', { ref: 'refs/heads/feega/abc123' }],
    ['POST https://api.github.com/repos/ada/site/pulls', { html_url: 'https://github.com/ada/site/pull/7' }]
  ]);

  const url = await github('gho_1', send).pullRequest({ repo: 'ada/site', ref: '', commit: 'c0', id: 'abc123', files: { 'src/App.jsx': 'new', 'old.css': null }, title: 'Edit with Feega', body: 'diff' });

  assert.equal(url, 'https://github.com/ada/site/pull/7');
  const body = (path) => calls.find((c) => c.method === 'POST' && c.url.endsWith(path)).body;
  assert.deepEqual(body('/git/trees'), {
    base_tree: 't0',
    tree: [
      { path: 'src/App.jsx', mode: '100644', type: 'blob', sha: 'blob-new' },
      { path: 'old.css', mode: '100644', type: 'blob', sha: null }
    ]
  });
  assert.deepEqual(body('/git/commits'), { message: 'Edit with Feega', tree: 't1', parents: ['c0'] });
  assert.deepEqual(body('/git/refs'), { ref: 'refs/heads/feega/abc123', sha: 'c1' });
  assert.deepEqual(body('/pulls'), { title: 'Edit with Feega', head: 'feega/abc123', base: 'main', body: 'diff' });
});

test('without a known base commit the head of the base branch is used', async () => {
  const { calls, send } = recorder([
    ['GET https://api.github.com/repos/ada/site/commits/dev', { sha: 'c9' }],
    ['GET https://api.github.com/repos/ada/site/git/commits/c9', { tree: { sha: 't9' } }],
    ['GET https://api.github.com/repos/ada/site', { default_branch: 'main' }],
    ['/git/blobs', { sha: 'b' }],
    ['/git/trees', { sha: 't' }],
    ['/git/commits', { sha: 'c' }],
    ['/git/refs', {}],
    ['/pulls', { html_url: 'u' }]
  ]);

  await github('gho_1', send).pullRequest({ repo: 'ada/site', ref: 'dev', commit: null, id: 'x', files: { a: 'b' }, title: 't', body: '' });

  assert.deepEqual(calls.find((c) => c.url.endsWith('/pulls')).body.base, 'dev');
  assert.deepEqual(calls.find((c) => c.method === 'POST' && c.url.endsWith('/git/commits')).body.parents, ['c9']);
});

test('a GitHub error names the call that failed', async () => {
  const { send } = recorder([]);

  await assert.rejects(github('gho_1', send).user(), /GET \/user: 404/);
});
