import type { Vivari } from '@vivari/core';
import { CLOUD_VM_SW_URL } from './access';

export async function bootCloudVm(): Promise<Vivari> {
  const { Vivari } = await import('@vivari/core');
  return Vivari.boot({ serviceWorkerUrl: CLOUD_VM_SW_URL });
}
