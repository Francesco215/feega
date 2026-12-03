<script lang="ts">
  import { _ } from 'svelte-i18n';
  import AppHead from '$lib/components/app/AppHead.svelte';
  import Links from '$lib/components/app/Links.svelte';

  let { data } = $props();
</script>

<svelte:head><title>Links · Feega</title></svelte:head>

<div>
  <AppHead title={$_('app.links.title')} />
  <Links links={data.links} />
</div>
