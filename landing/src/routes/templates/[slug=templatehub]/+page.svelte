<script lang="ts">
  import CollectionHub from '$lib/site/templates/CollectionHub.svelte';
  import ListingHub from '$lib/site/templates/ListingHub.svelte';

  let { data } = $props();
</script>

{#if data.collection}
  <CollectionHub collection={data.collection} />
{:else}
  <ListingHub {data} />
{/if}
