const SEPARATOR = ',';

export function isListed(email: string | null | undefined, allowlist: string | undefined): boolean {
  if (!email || !allowlist) {
    return false;
  }

  const emails = allowlist.split(SEPARATOR).map((entry) => entry.trim().toLowerCase());
  return emails.includes(email.toLowerCase());
}
