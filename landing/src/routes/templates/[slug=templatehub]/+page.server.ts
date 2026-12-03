import { EXCERPT_ID } from '$lib/site/templates/copy';
import { HUB_SLUGS, categoryOfSlug, collectionOfSlug } from '$lib/site/templates/paths';
import { excerptOf } from '$lib/site/templates/sources';
import type { HubFramework } from '$lib/site/templates/template';
import type { EntryGenerator, PageServerLoad } from './$types';

export const entries: EntryGenerator = () => HUB_SLUGS.map((slug) => ({ slug }));

export const load: PageServerLoad = async ({ params }) => {
  const collection = collectionOfSlug(params.slug);
  if (collection) {
    return { collection, category: undefined, framework: undefined, excerpt: undefined };
  }

  const category = categoryOfSlug(params.slug);
  if (category) {
    return { collection, category, framework: undefined, excerpt: undefined };
  }

  const framework = params.slug as HubFramework;

  return { collection, category: undefined, framework, excerpt: await excerptOf(EXCERPT_ID, framework) };
};
