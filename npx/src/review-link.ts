import { LinkMode, liveOf, reviewLinkOf, type Git } from '../../inspect/src/host/review-link';

type Print = {
  mode: LinkMode;
  cwd: string;
  base: string;
  git: Git;
  session: () => Promise<Record<string, unknown> | null>;
  say: (line: string) => void;
};

export async function printReviewLink({ mode, cwd, base, git, session, say }: Print): Promise<number> {
  const info = mode === LinkMode.Live ? await session() : null;

  try {
    const link = await reviewLinkOf({ git, cwd, base, mode, live: info && liveOf(info) });
    say(link.url);
    if (link.warning) {
      say(`feega: ${link.warning}`);
    }
    return 0;
  } catch (error) {
    say(`feega: ${(error as Error).message}`);
    return 1;
  }
}
