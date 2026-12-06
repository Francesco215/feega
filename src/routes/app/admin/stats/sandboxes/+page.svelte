<script lang="ts">
  import { enhance } from '$app/forms';
  import type { AbuseView } from '$lib/server/admin/sandbox-abuse';

  type Form = { error?: string; email?: string | null; userId?: string } | null;

  let { data, form }: { data: { view: AbuseView | null }; form?: Form } = $props();

  const UNAVAILABLE = 'The sandbox tables are not in the database yet.';
  const stamp = (ms: number) => new Date(ms).toISOString().slice(0, 16).replace('T', ' ');
</script>

<h2>Paused for review</h2>
{#if data.view}
  <div class="scroll"><table data-testid="sandbox-flags">
    <thead><tr><th>Since</th><th>Kind</th><th>Id</th><th>Why</th><th></th></tr></thead>
    <tbody>
      {#each data.view.flags as flag (flag.id)}
        <tr>
          <td>{stamp(flag.atMs)}</td>
          <td>{flag.subject}</td>
          <td class="name">{flag.who}</td>
          <td>{flag.reason}</td>
          <td>
            <form method="post" action="?/unpause" use:enhance>
              <input type="hidden" name="flag_id" value={flag.id} />
              <button type="submit" class="plain" aria-label="Unpause {flag.subject} {flag.who}">Unpause</button>
            </form>
          </td>
        </tr>
      {:else}
        <tr><td colspan="5">Nobody is paused.</td></tr>
      {/each}
    </tbody>
  </table></div>
  <p class="note">Flagged by the reaper when a user or an org passes the daily hours, opens or cost thresholds. New opens are refused until you unpause.</p>

  <h2>Last 50 sandboxes</h2>
  <div class="scroll"><table data-testid="sandbox-recent">
    <thead><tr><th>Opened</th><th>State</th><th>User</th><th>Org</th><th>Project</th><th>Repo</th><th></th></tr></thead>
    <tbody>
      {#each data.view.recent as row (row.id)}
        <tr>
          <td>{stamp(row.atMs)}</td>
          <td>{row.state}</td>
          <td class="name">{row.user}</td>
          <td class="name">{row.org}</td>
          <td class="name">{row.project}</td>
          <td>{row.repo}</td>
          <td>
            <form method="post" action="?/reveal" use:enhance>
              <input type="hidden" name="user_id" value={row.userId} />
              <button type="submit" class="plain" aria-label="Show the email of {row.user}">Who</button>
            </form>
          </td>
        </tr>
      {:else}
        <tr><td colspan="7">No sandbox opened yet.</td></tr>
      {/each}
    </tbody>
  </table></div>
  {#if form?.userId}
    <p class="note" data-testid="sandbox-who">{form.userId.slice(0, 8)}: {form.email ?? 'no account found'}</p>
  {/if}
  {#if form?.error}
    <p class="note error" role="alert">{form.error}</p>
  {/if}
{:else}
  <p class="note unavailable" data-testid="sandboxes-unavailable">{UNAVAILABLE}</p>
{/if}
