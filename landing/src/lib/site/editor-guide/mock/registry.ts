import type { Component } from 'svelte';
import { GuideId } from '..';
import BreakpointsFragment from './BreakpointsFragment.svelte';
import ChangesFragment from './ChangesFragment.svelte';
import LayersFragment from './LayersFragment.svelte';
import SharedFragment from './SharedFragment.svelte';
import StatesFragment from './StatesFragment.svelte';
import VariantsFragment from './VariantsFragment.svelte';

export const FRAGMENTS: Readonly<Record<GuideId, Component>> = {
  [GuideId.Shared]: SharedFragment,
  [GuideId.States]: StatesFragment,
  [GuideId.Breakpoints]: BreakpointsFragment,
  [GuideId.Variants]: VariantsFragment,
  [GuideId.Layers]: LayersFragment,
  [GuideId.Changes]: ChangesFragment
};
