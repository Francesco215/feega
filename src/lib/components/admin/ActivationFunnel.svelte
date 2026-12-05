<script lang="ts">
  import type { FailureRow, FunnelRow } from '$lib/admin/activation-funnel';

  type Funnel = { rows: FunnelRow[]; failures: FailureRow[] };

  let { funnel }: { funnel: Funnel | null } = $props();

  const UNAVAILABLE = 'The activation funnel needs the database update that is not applied yet.';
  const MINUS = '−';
  const NONE = '-';

  const rate = (value: number | null) => (value === null ? NONE : `${value}%`);
  const drop = (value: number | null) => (value === null ? NONE : value === 0 ? '0' : `${MINUS}${value}`);
</script>

<h2>Activation funnel</h2>
{#if funnel}
  <div class="funnel" data-testid="activation-funnel">
    {#each funnel.rows as row (row.id)}
      <div class="funnel-bar" style="--share: {row.ofFirst}%"><span>{row.label}</span></div>
    {/each}
  </div>

  <div class="scroll"><table>
    <thead><tr><th>Step</th><th>Installs</th><th>From previous step</th><th>Drop-off</th><th>Of installed</th></tr></thead>
    <tbody>
      {#each funnel.rows as row (row.id)}
        <tr><td>{row.label}</td><td>{row.installs}</td><td>{rate(row.stepRate)}</td><td>{drop(row.dropOff)}</td><td>{row.ofFirst}%</td></tr>
      {/each}
    </tbody>
  </table></div>
  <p class="note">Every install first seen in the range, failed ones included. A step counts the installs that reached it or any later step. CI runs are left out.</p>

  <h3>Why installs stopped</h3>
  {#if funnel.failures.length}
    <div class="scroll"><table>
      <thead><tr><th>Failure</th><th>Reason</th><th>Installs</th><th>Events</th></tr></thead>
      <tbody>
        {#each funnel.failures as row (`${row.label}-${row.reason}`)}
          <tr><td>{row.label}</td><td>{row.reason}</td><td>{row.installs}</td><td>{row.events}</td></tr>
        {/each}
      </tbody>
    </table></div>
  {:else}
    <p class="note">No failure events in this range.</p>
  {/if}
{:else}
  <p class="note unavailable" data-testid="funnel-unavailable">{UNAVAILABLE}</p>
{/if}
