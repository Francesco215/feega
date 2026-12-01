import { Readability, github, keeperOf } from './github.mjs';
import { sessionIdOf } from './sessions.mjs';

const VERDICT_TTL_MS = 5 * 60 * 1000;

export const Verdict = { Allowed: 'allowed', SignIn: 'sign-in', NoAccess: 'no-access', Unavailable: 'unavailable' };

export const REFUSALS = {
  [Verdict.SignIn]: 'sign in to join this session',
  [Verdict.NoAccess]: 'your GitHub account cannot read this repo',
  [Verdict.Unavailable]: 'GitHub is not responding, retry'
};

const VERDICT_OF = {
  [Readability.Readable]: Verdict.Allowed,
  [Readability.Unreadable]: Verdict.NoAccess,
  [Readability.Unavailable]: Verdict.Unavailable
};

const lasting = (verdict) => verdict !== Verdict.Unavailable;

export function accessOf({ env, sessions, send = fetch, now = Date.now }) {
  const app = { clientId: env.GITHUB_APP_CLIENT_ID, secret: env.GITHUB_APP_CLIENT_SECRET };
  const verdicts = new Map();

  async function asked(cookie, session, repo) {
    const onRenew = (grant) => sessions.update(cookie, { ...session, grant });
    const hub = github(keeperOf({ grant: session.grant, app, send, now, onRenew }), { send });
    return VERDICT_OF[await hub.canRead(repo)];
  }

  async function verdictOf(cookie, repo) {
    const session = sessions.of(cookie);
    if (!session?.grant) {
      return Verdict.SignIn;
    }

    const key = `${sessionIdOf(cookie)} ${repo}`;
    const held = verdicts.get(key);
    if (held && now() < held.until) {
      return held.verdict;
    }

    const verdict = await asked(cookie, session, repo);
    if (!lasting(verdict)) {
      return verdict;
    }

    verdicts.set(key, { verdict, until: now() + VERDICT_TTL_MS });
    return verdict;
  }

  return { verdictOf };
}
