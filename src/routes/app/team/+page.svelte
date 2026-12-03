<script lang="ts">
  import { page } from '$app/stores';
  import TeamPage from '$lib/components/team/TeamPage.svelte';
  import { joinedIn } from '$lib/team/joined';

  let { data, form } = $props();
</script>

<svelte:head><title>Team · Feega</title></svelte:head>

<TeamPage {data} {form} joined={joinedIn($page.url.searchParams)} />
