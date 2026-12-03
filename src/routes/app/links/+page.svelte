<script lang="ts">
  import { _ } from 'svelte-i18n';
  import PageTitle from '$lib/components/PageTitle.svelte';
  import Links from '$lib/components/app/Links.svelte';

  let { data } = $props();
</script>

<svelte:head><title>Links · Feega</title></svelte:head>

<div class="frame">
  <PageTitle text={$_('app.links.title')} />
  <Links links={data.links} />
</div>

<style>
  .frame {
    width: 100%;
    max-width: 1120px;
    margin-inline: auto;
    padding: var(--ui-space-8) var(--ui-space-6);
  }

  @media (max-width: 767px) {
    .frame {
      padding: var(--ui-space-4);
    }
  }
</style>
