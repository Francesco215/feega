<script lang="ts">
  import { onMount } from 'svelte';
  import { CloudAccess, CLOUD_WAITLIST_MAILTO, VmPhase } from '$lib/cloud/access';
  import { bootCloudVm } from '$lib/cloud/vm';

  let { data } = $props();
  let phase = $state(VmPhase.Booting);

  onMount(() => {
    if (data.access !== CloudAccess.Granted) {
      return;
    }
    if (!crossOriginIsolated) {
      phase = VmPhase.NotIsolated;
      return;
    }

    let vm: Awaited<ReturnType<typeof bootCloudVm>> | undefined;
    bootCloudVm()
      .then((booted) => {
        vm = booted;
        phase = VmPhase.Ready;
      })
      .catch(() => {
        phase = VmPhase.Failed;
      });

    return () => vm?.teardown();
  });
</script>

<main>
  <h1>Feega Cloud</h1>

  {#if data.access === CloudAccess.Granted}
    <p data-testid="cloud-vm-phase">{phase}</p>
    {#if phase === VmPhase.NotIsolated}
      <a href="/app/cloud" data-sveltekit-reload>Reload</a>
    {/if}
  {:else}
    <p>Feega Cloud is invite-only.</p>
    <a href={CLOUD_WAITLIST_MAILTO}>Join the waitlist</a>
  {/if}
</main>
