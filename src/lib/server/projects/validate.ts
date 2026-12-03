import { z } from 'zod';
import { Surface, type SeenInput, type BeatInput } from './store';

export const LIMITS = { name: 200, framework: 60, branch: 200, device: 120 } as const;

const REPO = /^[a-z0-9_.-]+\/[a-z0-9_.-]+$/;

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((value) => value || null);

const seenSchema = z.object({
  name: z.string().trim().min(1).max(LIMITS.name),
  framework: optionalText(LIMITS.framework),
  repo: z
    .string()
    .trim()
    .toLowerCase()
    .regex(REPO)
    .nullish()
    .transform((value) => value ?? null),
  branch: optionalText(LIMITS.branch)
});

const presenceSchema = z.object({
  surface: z.enum(Surface),
  device: optionalText(LIMITS.device),
  edited: z.boolean().default(false)
});

const PROJECT_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export const isProjectId = (value: string): boolean => PROJECT_ID.test(value);

export function parseSeen(body: unknown): SeenInput | null {
  const parsed = seenSchema.safeParse(body);

  return parsed.success ? parsed.data : null;
}

export function parsePresence(body: unknown): BeatInput | null {
  const parsed = presenceSchema.safeParse(body);

  return parsed.success ? parsed.data : null;
}
