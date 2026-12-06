<script lang="ts">
  import { onMount } from 'svelte';
  import Mark from '$lib/site/Mark.svelte';
  import ThanksPicker from '$lib/site/download/ThanksPicker.svelte';
  import { eventAttrs } from '$lib/site/analytics/attrs';
  import { MIRROR_URL, Mode, thanksFor, type Thanks } from '$lib/site/download/thanks';
  import { CardKind, QUICK_START_URL, THANKS_CARDS, THANKS_PAGE } from '$lib/site/download/thanks-copy';
  import { THANKS_META } from '$lib/site/seo';

  let thanks = $state<Thanks | null>(null);
  let frame = $state('');

  onMount(() => {
    thanks = thanksFor(location.search, navigator.userAgent);
    frame = thanks.mode === Mode.Auto && thanks.file ? thanks.file.href : '';
  });

  const cardEvents = (kind: CardKind) => {
    if (kind === CardKind.Github) {
      return eventAttrs('github_click', { place: 'thanks' });
    }

    if (kind === CardKind.Docs) {
      return eventAttrs('docs_click', { place: 'thanks' });
    }

    return {};
  };
</script>

<svelte:head>
  <title>{THANKS_META.title}</title>
  <meta name="description" content={THANKS_META.description} />
</svelte:head>

<div class="page site-wide">
  <h1 class="site-display">{THANKS_PAGE.title}</h1>

  {#if thanks?.file && thanks.mode !== Mode.Phone}
    <p class="status">
      {THANKS_PAGE.started}
      <a class="retry" href={thanks.file.href}>{THANKS_PAGE.retry}</a>
    </p>
    <p class="mirror"><a href={MIRROR_URL}>{THANKS_PAGE.mirror}</a></p>
  {/if}

  {#if thanks?.mode === Mode.Phone}
    <p class="status">{THANKS_PAGE.phone} <a class="retry" href="/download">{THANKS_PAGE.phoneLink}</a></p>
  {/if}

  {#if thanks?.mode === Mode.Pick}
    <ThanksPicker />
  {/if}

  {#if frame}
    <iframe class="hidden" title="download" src={frame} width="0" height="0" tabindex="-1" aria-hidden="true"></iframe>
  {/if}

  <section class="steps" aria-label={THANKS_PAGE.stepsLabel}>
    <ol>
      {#each THANKS_PAGE.steps as step, i (step.title)}
        <li>
          <span class="number">{i + 1}</span>
          <h2>{step.title}</h2>
          <p>{step.text}</p>
        </li>
      {/each}
    </ol>
    <a class="quick" href={QUICK_START_URL} {...eventAttrs('docs_click', { place: 'thanks_steps' })}>{THANKS_PAGE.stepsLink}</a>
  </section>

  <section class="cards" aria-label={THANKS_PAGE.cardsLabel}>
    <ul>
      {#each THANKS_CARDS as card (card.kind)}
        <li>
          <a href={card.href} {...cardEvents(card.kind)}>
            <span class="logo">{#if card.icon}{@html card.icon}{:else}<Mark size={24} />{/if}</span>
            <span class="name">{card.title}</span>
            <span class="text">{card.text}</span>
          </a>
        </li>
      {/each}
    </ul>
  </section>
</div>

<style>
  .page {
    padding: 140px 12px var(--site-section);
    color: var(--site-ink);
    font-size: 16px;
    line-height: 1.45;
  }

  h1 {
    margin: 0;
    font-size: clamp(52px, 15vw, 72px);
    text-transform: lowercase;
  }

  .status {
    margin: 24px 0 0;
    font-size: 20px;
  }

  .mirror {
    margin: 8px 0 0;
    opacity: 0.7;
  }

  a {
    color: inherit;
  }

  .retry {
    color: #ff5100;
  }

  .hidden {
    position: absolute;
    width: 0;
    height: 0;
    border: 0;
    visibility: hidden;
  }

  .steps {
    margin: 64px 0 0;
  }

  ol {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    grid-auto-rows: 1fr;
    gap: 12px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .steps li {
    padding: 20px;
    border: 1px solid var(--site-line);
    border-radius: var(--sx-radius-md);
  }

  .number {
    display: inline-grid;
    place-items: center;
    width: 28px;
    height: 28px;
    border-radius: 999px;
    background: #004dff;
    color: #fff;
    font-size: 14px;
    font-weight: 600;
  }

  h2 {
    margin: 14px 0 6px;
    font-size: 24px;
    font-weight: 400;
    letter-spacing: -0.04em;
  }

  .steps p {
    margin: 0;
    opacity: 0.7;
  }

  .quick {
    display: inline-block;
    margin: 20px 0 0;
  }

  .cards {
    margin: 48px 0 0;
  }

  ul {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    grid-auto-rows: 1fr;
    gap: 12px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .cards li {
    display: flex;
  }

  .cards a {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 6px;
    box-sizing: border-box;
    padding: 18px;
    border: 1px solid var(--site-line);
    border-radius: var(--sx-radius-md);
    text-decoration: none;
  }

  .cards a:hover {
    border-color: #ff5100;
  }

  .logo :global(svg) {
    display: block;
    width: 24px;
    height: 24px;
  }

  .name {
    font-size: 22px;
    letter-spacing: -0.03em;
  }

  .text {
    font-size: 15px;
    opacity: 0.7;
  }

  @media (min-width: 810px) {
    .page {
      padding: 180px 0 var(--site-section);
      font-size: 18px;
    }

    h1 {
      font-size: clamp(72px, 9vw, 140px);
    }

    ol {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }

    ul {
      grid-template-columns: repeat(4, minmax(0, 1fr));
    }
  }
</style>
