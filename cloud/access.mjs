import { github, keeperOf } from './github.mjs';
import { sessionIdOf } from './sessions.mjs';

const VERDICT_TTL_MS = 5 * 60 * 1000;

export const Verdict = { Allowed: 'allowed', SignIn: 'sign-in', NoAccess: 'no-access' };

export const REFUSALS = {
  [Verdict.SignIn]: 'sign in to join this session',
  [Verdict.NoAccess]: 'your GitHub account cannot read this repo'
};

export function accessOf({ env, sessions, send = fetch, now = Date.now }) {
  const app = { clientId: env.GITHUB_APP_CLIENT_ID, secret: env.GITHUB_APP_CLIENT_SECRET };
  const verdicts = new Map();

  async function asked(cookie, session, repo) {
    const onRenew = (grant) => sessions.update(cookie, { ...session, grant });
    const hub = github(keeperOf({ grant: session.grant, app, send, now, onRenew }), { send });
    return (await hub.canRead(repo)) ? Verdict.Allowed : Verdict.NoAccess;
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
    verdicts.set(key, { verdict, until: now() + VERDICT_TTL_MS });
    return verdict;
  }

  return { verdictOf };
}
