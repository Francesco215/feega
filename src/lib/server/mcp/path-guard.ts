export enum Access {
  Read = 'read',
  Write = 'write'
}

type Rule = { test: RegExp; blocks: readonly Access[] };

const BOTH = [Access.Read, Access.Write] as const;
const WRITE_ONLY = [Access.Write] as const;

const RULES: readonly Rule[] = [
  { test: /(^|\/)\.env[^/]*$/, blocks: BOTH },
  { test: /(^|\/)\.git(\/|$)/, blocks: BOTH },
  { test: /(^|\/)\.(aws|ssh)(\/|$)/, blocks: BOTH },
  { test: /(^|\/)(id_rsa|id_ed25519|\.dev\.vars|\.envrc|serviceaccount[^/]*\.json)$/, blocks: BOTH },
  { test: /\.(pem|key|p12|pfx)$/, blocks: BOTH },
  { test: /(^|\/)\.github(\/|$)/, blocks: WRITE_ONLY },
  { test: /(^|\/)\.(vscode|husky|devcontainer|idea|circleci|gitlab)(\/|$)/, blocks: WRITE_ONLY },
  { test: /(^|\/)(package\.json|\.npmrc|\.yarnrc[^/]*|\.pnpmfile\.cjs|\.gitlab-ci\.yml|lefthook\.ya?ml)$/, blocks: WRITE_ONLY }
];

const INVALID_SEGMENT = /[:\0]|[. ]$/;

function normalized(path: string): string {
  return path.normalize('NFC').toLowerCase().replace(/\\/g, '/').replace(/^\.?\/+/, '');
}

export function pathRefusal(path: string, access: Access): string | null {
  const clean = normalized(path);
  const refused = `Feega does not ${access} ${path} through MCP.`;

  if (clean.split('/').some((segment) => segment === '..' || INVALID_SEGMENT.test(segment))) {
    return refused;
  }

  return RULES.some((rule) => rule.blocks.includes(access) && rule.test.test(clean)) ? refused : null;
}
