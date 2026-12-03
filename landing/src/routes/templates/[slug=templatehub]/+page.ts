import { HUB_SLUGS, categoryOfSlug, collectionOfSlug } from '$lib/site/templates/paths';
import type { HubFramework } from '$lib/site/templates/template';
import type { EntryGenerator, PageLoad } from './$types';

export const entries: EntryGenerator = () => HUB_SLUGS.map((slug) => ({ slug }));

export const load: PageLoad = ({ params }) => {
  const collection = collectionOfSlug(params.slug);
  if (collection) {
    return { collection, category: undefined, framework: undefined };
  }

  const category = categoryOfSlug(params.slug);

  return category ? { collection, category, framework: undefined } : { collection, category: undefined, framework: params.slug as HubFramework };
};
