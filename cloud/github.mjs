const API = 'https://api.github.com';
const AUTHORIZE = 'https://github.com/login/oauth/authorize';
const ACCESS_TOKEN = 'https://github.com/login/oauth/access_token';
const INSTALL = 'https://github.com/apps';
const FILE_MODE = '100644';
const BRANCH_PREFIX = 'feega/';
const PAGE_SIZE = 100;
const JSON_TYPE = 'application/json';
const SECOND_MS = 1000;
const REFRESH_MARGIN_MS = 60 * SECOND_MS;
const HTTP_UNAUTHORIZED = 401;
const HTTP_FORBIDDEN = 403;
const HTTP_NOT_FOUND = 404;
const HTTP_TOO_MANY = 429;
const NOT_INTEGRATED = 'Resource not accessible by integration';

export const Readability = { Readable: 'readable', Unreadable: 'unreadable', Unavailable: 'unavailable' };

const rateLimited = (response) => response.status === HTTP_TOO_MANY || response.headers.get('x-ratelimit-remaining') === '0';

const READABILITY = [
  [(response) => response.ok, Readability.Readable],
  [rateLimited, Readability.Unavailable],
  [(response) => [HTTP_UNAUTHORIZED, HTTP_FORBIDDEN, HTTP_NOT_FOUND].includes(response.status), Readability.Unreadable]
];

const readabilityOf = (response) => READABILITY.find(([matches]) => matches(response))?.[1] ?? Readability.Unavailable;

export class AccessError extends Error {
  constructor(installUrl) {
    super(`Feega cannot reach this repo. Give Feega access to your repos: ${installUrl}`);
    this.installUrl = installUrl;
  }
}

export const authorizeUrl = ({ clientId, state, redirect }) => `${AUTHORIZE}?${new URLSearchParams({ client_id: clientId, state, redirect_uri: redirect })}`;

export const installUrlOf = (slug) => `${INSTALL}/${slug}/installations/new`;

async function exchange(fields, send, now) {
  const response = await send(ACCESS_TOKEN, {
    method: 'POST',
    headers: { accept: JSON_TYPE, 'content-type': JSON_TYPE },
    body: JSON.stringify(fields)
  });
  const answer = await response.json();
  if (!answer.access_token) {
    throw new Error(`GitHub refused the sign-in: ${answer.error ?? response.status}`);
  }

  const at = now();
  return {
    token: answer.access_token,
    expiresAt: at + (answer.expires_in ?? Infinity) * SECOND_MS,
    refreshToken: answer.refresh_token ?? null,
    refreshExpiresAt: at + (answer.refresh_token_expires_in ?? Infinity) * SECOND_MS
  };
}

export const grantOf = ({ clientId, secret, code, send = fetch, now = Date.now }) => exchange({ client_id: clientId, client_secret: secret, code }, send, now);

export function keeperOf({ grant, app, send = fetch, now = Date.now, onRenew = () => {} }) {
  let held = grant;
  let pending = null;

  async function refresh() {
    held = await exchange({ client_id: app.clientId, client_secret: app.secret, grant_type: 'refresh_token', refresh_token: held.refreshToken }, send, now);
    onRenew(held);
    return held.token;
  }

  function renew() {
    pending ??= refresh().finally(() => (pending = null));
    return pending;
  }

  async function current() {
    if (now() < held.expiresAt - REFRESH_MARGIN_MS) {
      return held.token;
    }

    return renew();
  }

  return { current, renew };
}

async function refusal(response, installUrl) {
  const refused = response.status === HTTP_FORBIDDEN || (response.status === HTTP_NOT_FOUND && (await response.clone().text()).includes(NOT_INTEGRATED));
  return refused ? new AccessError(installUrl) : null;
}

export function github(keeper, { send = fetch, installUrl = '' } = {}) {
  const base = { accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28' };

  async function attempt(method, path, body, token) {
    const headers = { ...base, authorization: `Bearer ${token}` };
    const init = body ? { method, headers: { ...headers, 'content-type': JSON_TYPE }, body: JSON.stringify(body) } : { method, headers };
    return send(`${API}${path}`, init);
  }

  async function answer(method, path, body) {
    const response = await attempt(method, path, body, await keeper.current());
    if (response.status !== HTTP_UNAUTHORIZED) {
      return response;
    }

    return attempt(method, path, body, await keeper.renew());
  }

  async function call(method, path, body) {
    const response = await answer(method, path, body);
    if (response.ok) {
      return response;
    }

    throw (await refusal(response, installUrl)) ?? new Error(`GitHub ${method} ${path.split('?')[0]}: ${response.status}`);
  }

  const read = async (path) => (await call('GET', path)).json();
  const write = async (path, body) => (await call('POST', path, body)).json();

  async function user() {
    const { login, avatar_url } = await read('/user');
    return { login, avatar: avatar_url };
  }

  async function pages(path, key) {
    const all = [];
    for (let page = 1; ; page++) {
      const batch = (await read(`${path}?per_page=${PAGE_SIZE}&page=${page}`))[key];
      all.push(...batch);
      if (batch.length < PAGE_SIZE) {
        return all;
      }
    }
  }

  async function repos() {
    const installations = await pages('/user/installations', 'installations');
    const lists = await Promise.all(installations.map((i) => pages(`/user/installations/${i.id}/repositories`, 'repositories')));
    return lists.flat().map((r) => ({ name: r.full_name, private: r.private, branch: r.default_branch, updated: r.pushed_at }));
  }

  async function branches(repo) {
    const list = await read(`/repos/${repo}/branches?per_page=${PAGE_SIZE}`);
    return list.map((b) => b.name);
  }

  async function canRead(repo) {
    try {
      return readabilityOf(await answer('GET', `/repos/${repo}`));
    } catch {
      return Readability.Unavailable;
    }
  }

  const tarball = async (repo, ref) => new Uint8Array(await (await call('GET', `/repos/${repo}/tarball/${ref}`)).arrayBuffer());

  async function headOf(repo, ref) {
    const { sha } = await read(`/repos/${repo}/commits/${ref}`);
    return sha;
  }

  async function entryOf(repo, path, content) {
    if (content === null) {
      return { path, mode: FILE_MODE, type: 'blob', sha: null };
    }

    const { sha } = await write(`/repos/${repo}/git/blobs`, { content, encoding: 'utf-8' });
    return { path, mode: FILE_MODE, type: 'blob', sha };
  }

  async function pullRequest({ repo, ref, commit, id, files, title, body }) {
    const base = ref || (await read(`/repos/${repo}`)).default_branch;
    const parent = commit ?? (await headOf(repo, base));
    const { tree } = await read(`/repos/${repo}/git/commits/${parent}`);
    const entries = await Promise.all(Object.entries(files).map(([path, content]) => entryOf(repo, path, content)));
    const changed = await write(`/repos/${repo}/git/trees`, { base_tree: tree.sha, tree: entries });
    const made = await write(`/repos/${repo}/git/commits`, { message: title, tree: changed.sha, parents: [parent] });
    const head = `${BRANCH_PREFIX}${id}`;
    await write(`/repos/${repo}/git/refs`, { ref: `refs/heads/${head}`, sha: made.sha });
    const pull = await write(`/repos/${repo}/pulls`, { title, head, base, body });

    return pull.html_url;
  }

  return { user, repos, canRead, branches, tarball, headOf, pullRequest };
}
