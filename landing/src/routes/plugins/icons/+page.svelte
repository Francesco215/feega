<script lang="ts">
  import Pixel from '$lib/site/alternatives/Pixel.svelte';
  import LabelBadges from '$lib/site/plugins/LabelBadges.svelte';
  import { ICONS_COPY, PACK_FACTS } from '$lib/site/plugins/icons';
  import { ICON_PACKS, PLUGINS_PATH, creditLine } from '$lib/site/plugins/plugins';
  import { ICONS_META } from '$lib/site/seo';
  import { primaryCta } from '$lib/site/install';
  import { lower } from '$lib/site/lower';
  import { eventAttrs } from '$lib/site/analytics/attrs';

  const open = primaryCta();
</script>

<svelte:head>
  <title>{ICONS_META.title}</title>
  <meta name="description" content={ICONS_META.description} />
  <meta property="og:title" content={ICONS_META.title} />
  <meta property="og:description" content={ICONS_META.description} />
</svelte:head>

<div class="raised">
  <main class="page site-wide">
    <a class="back" href={PLUGINS_PATH}>← plugins</a>

    <h1>{ICONS_COPY.heading}</h1>
    <p class="lead">{ICONS_COPY.lead}</p>

    <div class="table" role="region" aria-label="The four icon plugins side by side" tabindex="0">
      <table>
        <thead>
          <tr><th>plugin</th><th>holds</th><th>look</th><th>inserts as</th><th>licence</th></tr>
        </thead>
        <tbody>
          {#each ICON_PACKS as pack (pack.id)}
            {@const facts = PACK_FACTS[pack.id]}
            <tr>
              <th scope="row"><a href="#{pack.id}">{lower(pack.name)}</a></th>
              <td>{facts.size}</td>
              <td>{facts.looks}</td>
              <td>{facts.library}</td>
              <td>{facts.licence}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>

    <section>
      <h2>how they insert</h2>
      {#each ICONS_COPY.how as paragraph (paragraph)}<p class="text">{paragraph}</p>{/each}
    </section>

    {#each ICON_PACKS as pack (pack.id)}
      <section id={pack.id}>
        <header>
          <span class="icon"><Pixel icon={pack.icon} size={5} /></span>
          <div>
            <h2>{lower(pack.name)}</h2>
            <p class="labels"><LabelBadges labels={pack.labels} /></p>
            {#if pack.credit}<p class="meta">{lower(creditLine(pack.credit))} · <a href={pack.credit.url} rel="noopener">{pack.credit.url.replace('https://', '')}</a></p>{/if}
          </div>
        </header>
        <p class="text">{pack.description}</p>
      </section>
    {/each}

    <section>
      <h2>which one to pick</h2>
      {#each ICONS_COPY.pick as paragraph (paragraph)}<p class="text">{paragraph}</p>{/each}
    </section>

    <a class="cta" href={open.href} {...eventAttrs('download_click', { target: 'download_page', place: 'plugin' })}>open in feega</a>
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

  .back {
    color: var(--sx-ink-2);
    text-decoration: none;
  }

  h1 {
    margin: 32px 0 0;
    font-size: 56px;
    line-height: 0.95;
    letter-spacing: -0.05em;
    font-weight: 400;
  }

  .lead {
    max-width: 760px;
    margin: 20px 0 40px;
    font-size: 20px;
    line-height: 1.35;
    opacity: 0.75;
  }

  .table {
    overflow-x: auto;
  }

  table {
    width: 100%;
    min-width: 720px;
    border-collapse: collapse;
    font-size: 15px;
  }

  th,
  td {
    padding: 12px 16px 12px 0;
    border-bottom: 1px solid var(--sx-grey-1);
    text-align: left;
    vertical-align: top;
  }

  thead th {
    font-family: var(--sx-mono);
    font-size: 13px;
    font-weight: 400;
    opacity: 0.6;
  }

  tbody a {
    color: inherit;
  }

  section {
    margin-top: 64px;
    scroll-margin-top: 100px;
  }

  h2 {
    margin: 0 0 16px;
    font-size: 32px;
    letter-spacing: -0.04em;
    font-weight: 400;
  }

  header {
    display: flex;
    align-items: center;
    gap: 20px;
  }

  header h2 {
    margin: 0;
  }

  .icon {
    display: grid;
    place-items: center;
    width: 72px;
    height: 72px;
    border-radius: 10px;
    background: var(--sx-grey-1);
  }

  .labels {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin: 8px 0 0;
  }

  .meta {
    margin: 8px 0 0;
    font-family: var(--sx-mono);
    font-size: 13px;
    opacity: 0.6;
  }

  .meta a {
    color: inherit;
  }

  .text {
    max-width: 760px;
    margin: 16px 0 0;
    opacity: 0.85;
  }

  .cta {
    display: inline-block;
    margin-top: 64px;
    padding: 12px 22px;
    border-radius: 999px;
    background: var(--sx-accent);
    color: #000;
    text-decoration: none;
    font-weight: 500;
  }

  @media (min-width: 810px) {
    .page {
      padding: 160px 0 var(--site-section);
      font-size: 18px;
    }

    h1 {
      font-size: 96px;
    }
  }
</style>
