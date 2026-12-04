import { cloudRoute } from '$lib/server/cloud-vm/call';
import { templateHandler } from '$lib/server/projects/template-handler';

export const GET = cloudRoute((_call, url) => templateHandler(url));
