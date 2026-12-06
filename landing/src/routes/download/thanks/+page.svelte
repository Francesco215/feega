<script lang="ts">
  import { onMount } from 'svelte';
  import ThanksPicker from '$lib/site/download/ThanksPicker.svelte';
  import { eventAttrs } from '$lib/site/analytics/attrs';
  import { MIRROR_URL, Mode, thanksFor, type Thanks } from '$lib/site/download/thanks';
  import { LinkKind, QUICK_START_URL, THANKS_LINKS, THANKS_PAGE } from '$lib/site/download/thanks-copy';
  import { THANKS_META } from '$lib/site/seo';

  let thanks = $state<Thanks | null>(null);
  let frame = $state('');

  onMount(() => {
    thanks = thanksFor(location.search, navigator.userAgent);
    frame = thanks.mode === Mode.Auto && thanks.file ? thanks.file.href : '';
  });

  const linkEvents = (kind: LinkKind) => {
    if (kind === LinkKind.Github) {
      return eventAttrs('github_click', { place: 'thanks' });
    }

    if (kind === LinkKind.Docs) {
      return eventAttrs('docs_click', { place: 'thanks' });
    }

    return {};
  };
</script>

<svelte:head>
  <title>{THANKS_META.title}</title>
  <meta name="description" content={THANKS_META.description} />
</svelte:head>

<div class="raised">
  <main class="page site-wide">
    <h1>{THANKS_PAGE.title}</h1>

    {#if thanks?.file && thanks.mode !== Mode.Phone}
      <p class="lead">{THANKS_PAGE.started} <a href={thanks.file.href}>{THANKS_PAGE.retry}</a></p>
      <p class="note"><a href={MIRROR_URL}>{THANKS_PAGE.mirror}</a></p>
    {/if}

    {#if thanks?.mode === Mode.Phone}
      <p class="lead">{THANKS_PAGE.phone} <a href="/download">{THANKS_PAGE.phoneLink}</a></p>
    {/if}

    {#if thanks?.mode === Mode.Pick}
      <ThanksPicker />
    {/if}

    {#if frame}
      <iframe class="hidden" title="download" src={frame} width="0" height="0" tabindex="-1" aria-hidden="true"></iframe>
    {/if}

    <h2>{THANKS_PAGE.stepsLabel}</h2>
    <ul class="reqs">
      {#each THANKS_PAGE.steps as step (step.title)}
        <li><strong>{step.title}</strong>. {step.text}</li>
      {/each}
    </ul>
    <p class="note"><a href={QUICK_START_URL} {...eventAttrs('docs_click', { place: 'thanks_steps' })}>{THANKS_PAGE.stepsLink}</a></p>

    <p class="links">
      {#each THANKS_LINKS as link (link.kind)}
        <a href={link.href} {...linkEvents(link.kind)}>{link.label}</a>
      {/each}
    </p>
  </main>
</div>

<style>
  .raised {
    background: var(--site-raised);
  }

  .page {
    padding: 140px 12px var(--site-section);
    color: var(--site-ink);
    font-size: 16px;
    line-height: 1.45;
  }

  h1 {
    margin: 0;
    font-size: 64px;
    line-height: 0.95;
    letter-spacing: -0.05em;
  }

  h2 {
    margin: 56px 0 16px;
    font-size: 28px;
    letter-spacing: -0.04em;
  }

  .lead {
    margin: 20px 0 8px;
    font-size: 20px;
    opacity: 0.7;
  }

  .note {
    margin: 12px 0 0;
    opacity: 0.7;
  }

  a {
    color: inherit;
  }

  .hidden {
    position: absolute;
    width: 0;
    height: 0;
    border: 0;
    visibility: hidden;
  }

  .reqs {
    display: grid;
    gap: 12px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .reqs li::before {
    content: '';
    display: inline-block;
    width: 7px;
    height: 7px;
    margin-right: 10px;
    border-radius: var(--ui-radius-xs, 2px);
    background: #ff5100;
  }

  .links {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 24px;
    margin: 56px 0 0;
  }

  @media (min-width: 810px) {
    .page {
      padding: 160px 0 var(--site-section);
      font-size: 18px;
    }

    h1 {
      font-size: 120px;
    }

    .lead {
      font-size: 26px;
    }
  }
</style>
