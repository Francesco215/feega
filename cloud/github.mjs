const API = 'https://api.github.com';
const AUTHORIZE = 'https://github.com/login/oauth/authorize';
const ACCESS_TOKEN = 'https://github.com/login/oauth/access_token';
const SCOPE = 'repo';
const FILE_MODE = '100644';
const BRANCH_PREFIX = 'feega/';
const REPOS_PAGE = 100;
const JSON_TYPE = 'application/json';

export const authorizeUrl = ({ clientId, state, redirect }) => `${AUTHORIZE}?${new URLSearchParams({ client_id: clientId, scope: SCOPE, state, redirect_uri: redirect })}`;

export async function tokenOf({ clientId, secret, code, send = fetch }) {
  const response = await send(ACCESS_TOKEN, {
    method: 'POST',
    headers: { accept: JSON_TYPE, 'content-type': JSON_TYPE },
    body: JSON.stringify({ client_id: clientId, client_secret: secret, code })
  });
  const answer = await response.json();
  if (!answer.access_token) {
    throw new Error(`GitHub refused the sign-in: ${answer.error ?? response.status}`);
  }

  return answer.access_token;
}

export function github(token, send = fetch) {
  const headers = { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28' };

  async function call(method, path, body) {
    const init = body ? { method, headers: { ...headers, 'content-type': JSON_TYPE }, body: JSON.stringify(body) } : { method, headers };
    const response = await send(`${API}${path}`, init);
    if (!response.ok) {
      throw new Error(`GitHub ${method} ${path.split('?')[0]}: ${response.status}`);
    }

    return response;
  }

  const read = async (path) => (await call('GET', path)).json();
  const write = async (path, body) => (await call('POST', path, body)).json();

  async function user() {
    const { login, avatar_url } = await read('/user');
    return { login, avatar: avatar_url };
  }

  async function repos() {
    const list = await read(`/user/repos?per_page=${REPOS_PAGE}&sort=pushed&affiliation=owner,collaborator,organization_member`);
    return list.map((r) => ({ name: r.full_name, private: r.private, branch: r.default_branch }));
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

  return { user, repos, tarball, headOf, pullRequest };
}
