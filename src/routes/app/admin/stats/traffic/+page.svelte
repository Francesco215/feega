<script lang="ts">
  import BarsLine from '$lib/components/admin/BarsLine.svelte';
  import CountryBars from '$lib/components/admin/CountryBars.svelte';
  import RankedTable from '$lib/components/admin/RankedTable.svelte';
  import Tile from '$lib/components/admin/Tile.svelte';

  let { data } = $props();

  const NOT_ENABLED = 'Analytics not enabled for this project';
  const READ_FAILED = "Couldn't read Vercel Analytics.";

  const traffic = $derived(data.traffic);
  const weekly = (weeks: { day: string; visitors: number; pageviews: number }[], key: 'visitors' | 'pageviews') => weeks.map((week) => ({ day: week.day, value: week[key] }));
  const signed = (change: number | null) => (change === null ? '-' : `${change > 0 ? '+' : ''}${change}%`);
</script>

{#if traffic?.status === 'ok'}
  {@const selected = traffic.selected}

  <h2>All sites</h2>
  <div class="tiles">
    <Tile value={traffic.combined.last.visitors} label="Visitors, last full week" />
    <Tile value={signed(traffic.combined.last.visitorsChange)} label="Visitors, week over week" />
    <Tile value={traffic.combined.last.pageviews} label="Pageviews, last full week" />
    <Tile value={signed(traffic.combined.last.pageviewsChange)} label="Pageviews, week over week" />
  </div>
  <BarsLine points={weekly(traffic.combined.weeks, 'visitors')} label="Combined visitors per week" valueName="Combined visitors per week" />

  <h3>By site</h3>
  <div class="scroll"><table>
    <thead><tr><th>Site</th><th>Visitors</th><th>Change</th><th>Pageviews</th><th>Change</th></tr></thead>
    <tbody>
      {#each traffic.sites as site (site.id)}
        {#if site.last}
          <tr><td>{site.label}</td><td>{site.last.visitors}</td><td>{signed(site.last.visitorsChange)}</td><td>{site.last.pageviews}</td><td>{signed(site.last.pageviewsChange)}</td></tr>
        {:else}
          <tr class="muted"><td>{site.label}</td><td colspan="4">{site.state === 'disabled' ? NOT_ENABLED : READ_FAILED}</td></tr>
        {/if}
      {/each}
    </tbody>
  </table></div>
  <p class="note">Last full week against the week before. The latest bar can be a week still in progress.</p>

  <h2>{selected.label}</h2>
  <nav class="range" aria-label="Site">
    {#each traffic.sites as site (site.id)}
      <a href={site.href} aria-current={site.id === selected.id ? 'true' : undefined}>{site.label}</a>
    {/each}
  </nav>

  {#if selected.state === 'ok' && selected.last}
    <div class="tiles">
      <Tile value={selected.last.visitors} label="Visitors, last full week" />
      <Tile value={signed(selected.last.visitorsChange)} label="Visitors, week over week" />
      <Tile value={selected.last.pageviews} label="Pageviews, last full week" />
      <Tile value={signed(selected.last.pageviewsChange)} label="Pageviews, week over week" />
    </div>

    <BarsLine points={weekly(selected.weeks, 'visitors')} label="Visitors per week" valueName="Visitors per week" />
    <BarsLine points={weekly(selected.weeks, 'pageviews')} label="Pageviews per week" valueName="Pageviews per week" />

    <RankedTable title="Top pages" head="Page" rows={selected.pages} />
    <RankedTable title="Top referrers" head="Referrer" rows={selected.referrers} />
    <h3>Top countries</h3>
    {#if selected.countries?.length}
      <CountryBars rows={selected.countries} />
    {:else}
      <p class="empty">{selected.countries ? 'No traffic in this range.' : READ_FAILED}</p>
    {/if}
    <RankedTable title="Devices" head="Device" rows={selected.devices} />
    <p class="note">Top ten of each list, for the selected range. Visitors are counted per list, so they do not add up across lists.</p>
  {:else}
    <p class="empty">{selected.state === 'disabled' ? NOT_ENABLED : READ_FAILED}</p>
  {/if}
{:else if traffic?.status === 'no-token'}
  <p class="empty">Traffic needs a Vercel access token. Set {traffic.envVar} on the server and reload.</p>
{:else}
  <p class="empty">{READ_FAILED}</p>
{/if}
