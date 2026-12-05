<script lang="ts">
  import Failed from '$lib/components/admin/Failed.svelte';
  import CohortTable from '$lib/components/admin/CohortTable.svelte';
  import RetentionBenchmarks from '$lib/components/admin/RetentionBenchmarks.svelte';
  import RetentionCurve from '$lib/components/admin/RetentionCurve.svelte';

  let { data } = $props();
</script>

<h2>Daily retention</h2>
{#if data.insights}
  <RetentionCurve rows={data.insights.dailyRetention} />
  <p class="note">New installs of the range seen again exactly N days after their first day. Installs too young for day N are left out.</p>

  <h2>Weekly cohorts</h2>
  <CohortTable rows={data.insights.weeklyCohorts} />
  <p class="note">Share of the cohort active in the Nth week after its first week. A week shows once it is over.</p>

  <h2>Benchmarks</h2>
  <RetentionBenchmarks daily={data.insights.dailyRetention} cohorts={data.insights.weeklyCohorts} />
{:else}
  <Failed text="Couldn't load these charts." />
{/if}

<h2>Funnel, installs first seen in the last 30 days</h2>
{#if data.funnel}
<div class="scroll"><table>
  <thead><tr><th>Step</th><th>Installs</th><th>Of first seen</th></tr></thead>
  <tbody>
    {#each data.funnel as row (row.step)}
      <tr><td>{row.step}</td><td>{row.installs}</td><td>{row.percent}%</td></tr>
    {/each}
  </tbody>
</table></div>
{:else}
<Failed />
{/if}

<h2>Retention by weekly cohort</h2>
{#if data.retention}
<div class="scroll"><table>
  <thead><tr><th>Cohort</th><th>Installs</th><th>+1</th><th>+2</th><th>+4</th><th>+8</th></tr></thead>
  <tbody>
    {#each data.retention as row (row.cohort)}
      <tr><td>{row.cohort}</td><td>{row.installs}</td><td>{row.w1}%</td><td>{row.w2}%</td><td>{row.w4}%</td><td>{row.w8}%</td></tr>
    {/each}
  </tbody>
</table></div>
{:else}
<Failed />
{/if}
