<script lang="ts">
  type Range = { preset: string; from: string; to: string };

  let { range }: { range: Range } = $props();

  const PRESETS = [
    ['7d', '7 days'],
    ['30d', '30 days'],
    ['90d', '90 days']
  ] as const;
</script>

<nav class="range" aria-label="Date range">
  {#each PRESETS as [preset, label] (preset)}
    <a href="?range={preset}" aria-current={range.preset === preset ? 'true' : undefined}>{label}</a>
  {/each}
  <form method="get" class="custom">
    <input type="hidden" name="range" value="custom" />
    <input type="date" name="from" aria-label="From" value={range.from} required />
    <input type="date" name="to" aria-label="To" value={range.to} required />
    <button type="submit" aria-current={range.preset === 'custom' ? 'true' : undefined}>Apply</button>
  </form>
</nav>
