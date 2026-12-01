export enum CloudAccess {
  Granted = 'granted',
  InviteOnly = 'invite-only'
}

export enum VmPhase {
  Booting = 'Starting the VM…',
  Ready = 'VM ready.',
  NotIsolated = 'This page needs a full reload to run the VM.',
  Failed = 'The VM could not start.'
}

export const CLOUD_PATH = '/app/cloud';
export const CLOUD_VM_SW_URL = '/cloud-vm/sw.js';
export const CLOUD_WAITLIST_MAILTO = 'mailto:hi@feega.app?subject=Feega%20Cloud%20waitlist';
