<script lang="ts">
  import AppHead from '$lib/components/app/AppHead.svelte';
  import RangeFilter from './RangeFilter.svelte';

  type Range = { preset: string; from: string; to: string };

  let { title, range, ranged }: { title: string; range: Range; ranged: boolean } = $props();
</script>

<AppHead {title} />

{#if ranged}
  <RangeFilter {range} />
{/if}
