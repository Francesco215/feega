<script lang="ts">
  import CloudApp from '$lib/cloud/CloudApp.svelte';

  let { data } = $props();
</script>

<CloudApp access={data.access} />
