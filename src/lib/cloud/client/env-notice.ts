const EXAMPLES = ['.env.example', 'env.example', '.env.sample', 'env.sample', '.env.local.example'];
const ENV_FILES = ['.env', '.env.local', '.env.development', '.env.development.local'];
const PLACEHOLDER = /^(|["']{2}|.*(add_your|your[_-]|changeme|<.*>|xxx|replace).*)$/i;
const DATABASE = /MONGO|DATABASE_URL|POSTGRES|MYSQL|REDIS|SUPABASE|(^|_)DB(_|$)/;
const NAME_LIMIT = 8;

const decoded = (bytes: Uint8Array) => new TextDecoder().decode(bytes);

function missingNames(example: string) {
  const pairs = example
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#') && line.includes('='))
    .map((line) => [line.slice(0, line.indexOf('=')).trim(), line.slice(line.indexOf('=') + 1).trim()]);

  return pairs.filter(([, value]) => PLACEHOLDER.test(value)).map(([name]) => name);
}

export function envNoticeOf(files: Record<string, Uint8Array>) {
  const example = EXAMPLES.find((path) => files[path]);
  if (!example || ENV_FILES.some((path) => files[path])) {
    return null;
  }

  const names = missingNames(decoded(files[example]));
  if (!names.length) {
    return null;
  }

  const shown = names.slice(0, NAME_LIMIT).join(', ');
  const more = names.length > NAME_LIMIT ? ` and ${names.length - NAME_LIMIT} more` : '';
  const database = names.some((name) => DATABASE.test(name)) ? ' It needs a database, and Cloud has none.' : '';

  return `${example} lists values this repository needs and does not ship: ${shown}${more}.${database} The app may fail when it reaches them.`;
}
