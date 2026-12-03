import { createHash } from 'node:crypto';
import { text } from '@sveltejs/kit';
import { z } from 'zod';

export type FailureSeat = { userId: string; login: string; log: (entry: Record<string, unknown>) => void };

const NO_CONTENT = 204;
const BAD_REQUEST = 400;
const MAX_SHORT = 64;
const MAX_MESSAGE = 500;
const MAX_FRAME = 300;
const MAX_FRAMES = 3;
const MAX_ENGINE = 300;
const LABEL_CHARS = 12;

const short = z.string().max(MAX_SHORT);

const FailureReport = z.object({
  stage: short,
  attempt: z.number().int().min(1).max(2),
  outcome: z.enum(['repairing', 'failed', 'crashed']),
  temperature: z.enum(['cold', 'warm']),
  message: z.string().min(1).max(MAX_MESSAGE),
  name: short,
  frames: z.array(z.string().max(MAX_FRAME)).max(MAX_FRAMES * 2),
  repo: z.string().max(MAX_FRAME),
  engine: z.string().max(MAX_ENGINE),
  assetVersion: short,
  status: z.number().int().optional()
});

const hashOf = (repo: string) => createHash('sha256').update(repo.toLowerCase()).digest('hex').slice(0, LABEL_CHARS);

export function repoLabelOf(repo: string, login: string): string {
  const owner = repo.split('/')[0].toLowerCase();

  return login && owner === login.toLowerCase() ? repo : hashOf(repo);
}

const clipped = (value: string, max: number) => value.slice(0, max);

export async function bootFailure(call: FailureSeat, _url: URL, body: Record<string, unknown>): Promise<Response> {
  const parsed = FailureReport.safeParse({ ...body, message: clipped(String(body.message ?? ''), MAX_MESSAGE) });
  if (!parsed.success) {
    return text('not a boot failure report', { status: BAD_REQUEST });
  }

  const { repo, frames, ...rest } = parsed.data;
  call.log({ ...rest, frames: frames.slice(0, MAX_FRAMES), repo: repoLabelOf(repo, call.login), userId: call.userId });

  return new Response(null, { status: NO_CONTENT });
}
