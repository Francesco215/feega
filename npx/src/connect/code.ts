export type Room = { repo: string; ref: string };

export function roomOf(code: string): Room | null {
  try {
    const { repo, ref } = JSON.parse(Buffer.from(code.split('.')[0], 'base64url').toString('utf8'));
    return typeof repo === 'string' && typeof ref === 'string' ? { repo, ref } : null;
  } catch {
    return null;
  }
}
