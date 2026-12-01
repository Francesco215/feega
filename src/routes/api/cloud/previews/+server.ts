import { cloudApi } from '$lib/server/cloud-vm/api';
import { cloudRoute } from '$lib/server/cloud-vm/call';

export const POST = cloudRoute(cloudApi.publishPreview);
export const DELETE = cloudRoute(cloudApi.revokePreview);
