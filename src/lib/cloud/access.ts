export enum CloudAccess {
  Open = 'open',
  SeatsRequired = 'seats_required'
}

export enum VmPhase {
  Booting = 'Starting the VM…',
  Ready = 'VM ready.',
  NotIsolated = 'This page needs a full reload to run the VM.',
  Failed = 'The VM could not start.'
}

export const CLOUD_PATH = '/app/cloud';
export const CLOUD_VM_SW_URL = '/cloud-vm/sw.js';
