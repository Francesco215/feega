export enum Budget {
  Tight = 'tight',
  Roomy = 'roomy'
}

export type Device = { userAgent: string; platform: string; maxTouchPoints: number; deviceMemory?: number };

const IOS_DEVICE = /iPhone|iPad|iPod/;
const TOUCH_MAC = 'MacIntel';
const MULTI_TOUCH = 1;
const TIGHT_DEVICE_MEMORY_GB = 4;

const isIos = ({ userAgent, platform, maxTouchPoints }: Device) => IOS_DEVICE.test(userAgent) || (platform === TOUCH_MAC && maxTouchPoints > MULTI_TOUCH);

export const budgetOf = (device: Device): Budget => (isIos(device) || (device.deviceMemory ?? Infinity) <= TIGHT_DEVICE_MEMORY_GB ? Budget.Tight : Budget.Roomy);

const KEEPS_DEPS: Record<Budget, boolean> = { [Budget.Tight]: false, [Budget.Roomy]: true };

export const keepsDeps = (budget: Budget) => KEEPS_DEPS[budget];

export const browserBudget = (): Budget => budgetOf({ userAgent: navigator.userAgent, platform: navigator.platform, maxTouchPoints: navigator.maxTouchPoints, deviceMemory: (navigator as Navigator & { deviceMemory?: number }).deviceMemory });
