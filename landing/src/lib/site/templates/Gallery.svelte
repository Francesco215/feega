<script lang="ts">
  import { ANY_COLLECTION, collectionChoices, inCollection, type CollectionChoice } from '../../../../../packages/library/src/collections';
  import { lower } from '../lower';
  import { CATEGORY_COPY } from './copy';
  import { categoryPath } from './paths';
  import TemplateCard from './TemplateCard.svelte';
  import { THEMES } from './themes';
  import { Category, Filters, Theme, type Framework, type Template } from './template';

  let { templates, filters = Filters.Full, framework }: { templates: readonly Template[]; filters?: Filters; framework?: Framework } = $props();

  const ALL = 'all';
  const MIN_TAG_USES = 2;

  let category = $state<string>(ALL);
  let tag = $state<string>(ALL);
  let collection = $state<CollectionChoice>(ANY_COLLECTION);
  let theme = $state<Theme>(Theme.Dark);

  const categories = Object.values(Category);
  const collections = $derived(collectionChoices(templates));

  const tags = $derived.by(() => {
    const counts = new Map<string, number>();
    for (const t of templates) {
      for (const name of t.tags) {
        counts.set(name, (counts.get(name) ?? 0) + 1);
      }
    }

    return [...counts.entries()].filter(([, n]) => n >= MIN_TAG_USES).map(([name]) => name).sort();
  });

  const shown = (t: Template) => (category === ALL || t.category === category) && (tag === ALL || t.tags.includes(tag)) && inCollection(t, collection);

  const visible = $derived(templates.filter(shown).length);
</script>

<div class="tpl-bar">
  {#if filters === Filters.Full}
    <div class="chips" role="group" aria-label="Category">
      <button type="button" aria-pressed={category === ALL} onclick={() => (category = ALL)}>{lower('All')}</button>
      {#each categories as c (c)}
        <button type="button" aria-pressed={category === c} onclick={() => (category = c)}>{lower(CATEGORY_COPY[c].label)}</button>
      {/each}
    </div>
  {/if}
  <select class="choice" bind:value={collection} aria-label="Collection">
    {#each collections as c (c.id)}
      <option value={c.id}>{lower(c.label)} ({c.count})</option>
    {/each}
  </select>
  {#if tags.length > 0}
    <div class="chips tags" role="group" aria-label="Tags">
      <button type="button" aria-pressed={tag === ALL} onclick={() => (tag = ALL)}>{lower('Any tag')}</button>
      {#each tags as name (name)}
        <button type="button" aria-pressed={tag === name} onclick={() => (tag = name)}>{name}</button>
      {/each}
    </div>
  {/if}
  <div class="chips icons theme" role="group" aria-label="Thumbnail theme">
    {#each THEMES as option (option.value)}
      <button type="button" aria-pressed={theme === option.value} aria-label={option.label} title={option.label} onclick={() => (theme = option.value)}>
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{@html option.icon}</svg>
      </button>
    {/each}
  </div>
</div>

<p class="fine count" aria-live="polite">{visible} of {templates.length} templates</p>

<div class="tpl-grid">
  {#each templates as template (template.id)}
    <div class="cell" hidden={!shown(template)}>
      <TemplateCard {template} {theme} {framework} />
    </div>
  {/each}
</div>

{#if filters === Filters.Full}
  <p class="fine hubs">
    {#each categories as c, i (c)}{#if i > 0} · {/if}<a href={categoryPath(c)}>{lower(CATEGORY_COPY[c].label)} →</a>{/each}
  </p>
{/if}
