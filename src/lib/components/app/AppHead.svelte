<script lang="ts">
  import { _ } from 'svelte-i18n';
  import type { Snippet } from 'svelte';
  import PageTitle from '$lib/components/PageTitle.svelte';

  let { title, lead = null, actions }: { title: string; lead?: string | null; actions?: Snippet } = $props();
</script>

<header class="head">
  <div>
    <p class="fd-kicker">{$_('app.kicker')}</p>
    <PageTitle text={title} />
    {#if lead}<p class="lead">{lead}</p>{/if}
  </div>
  {#if actions}<div class="actions">{@render actions()}</div>{/if}
</header>

<style>
  .head {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 24px;
    margin-bottom: 44px;
  }

  .lead {
    max-width: 640px;
    margin: 18px 0 0;
    font-size: 17px;
    line-height: 1.5;
    color: var(--sx-ink-2);
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: flex-end;
    gap: 10px;
  }

  @media (max-width: 767px) {
    .head {
      flex-direction: column;
      align-items: flex-start;
      margin-bottom: 28px;
    }
  }
</style>
