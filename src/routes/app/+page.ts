import type { PageLoad } from './$types';
import { loadBootstrap } from '$lib/dashboard/api';

export const load: PageLoad = async ({ depends, data }) => {
  const { flags } = await loadBootstrap(depends);
  return { name: flags.name, links: data.links };
};
