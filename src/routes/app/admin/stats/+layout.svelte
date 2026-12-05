<script lang="ts">
  import '$lib/styles/tailwind.css';
  import { page } from '$app/stores';
  import AdminShell from '$lib/components/admin/AdminShell.svelte';
  import StatsHeader from '$lib/components/admin/StatsHeader.svelte';
  import { ADMIN_PAGES, activeAdminPage } from '$lib/admin/pages';

  let { data, children } = $props();

  const current = $derived(ADMIN_PAGES.find((entry) => entry.id === activeAdminPage($page.url.pathname)));
</script>

<svelte:head><title>{current?.label ?? 'Stats'} · Feega</title></svelte:head>

<AdminShell pathname={$page.url.pathname} search={$page.url.search}>
  <div data-testid="admin-stats">
    <StatsHeader title={current?.label ?? 'Stats'} range={data.range} ranged={current?.ranged ?? false} />
    {@render children()}
  </div>
</AdminShell>
