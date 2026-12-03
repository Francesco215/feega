<script lang="ts">
  import '$lib/styles/tailwind.css';
  import { page } from '$app/stores';
  import AppShell from '$lib/components/app/AppShell.svelte';

  let { data, children } = $props();
</script>

<AppShell profile={data.profile} org={data.org} workspaces={data.workspaces} pathname={$page.url.pathname}>
  {@render children()}
</AppShell>
