<script lang="ts">
  import { eventAttrs } from '../analytics/attrs';
  import { DESKTOP_FILES } from './thanks';
  import { thanksPath } from './path';
  import { THANKS_PAGE } from './thanks-copy';
</script>

<section class="pick" aria-label={THANKS_PAGE.pickTitle}>
  <h2>{THANKS_PAGE.pickTitle}</h2>
  <p>{THANKS_PAGE.pickLead}</p>
  <ul>
    {#each DESKTOP_FILES as file (file.target)}
      <li><a href={thanksPath(file.target)} data-sveltekit-reload {...eventAttrs('download_click', { target: file.target, place: 'thanks_picker' })}>{file.label}</a></li>
    {/each}
  </ul>
</section>

<style>
  .pick {
    margin: 48px 0 0;
  }

  h2 {
    margin: 0;
    font-size: 28px;
    font-weight: 400;
    letter-spacing: -0.04em;
  }

  p {
    margin: 8px 0 20px;
    opacity: 0.7;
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

  li {
    display: flex;
  }

  a {
    flex: 1;
    display: grid;
    place-items: center;
    padding: 18px 12px;
    border: 1px solid var(--site-line);
    border-radius: var(--sx-radius-md);
    color: inherit;
    text-decoration: none;
    text-align: center;
  }

  a:hover {
    border-color: #ff5100;
  }

  @media (min-width: 810px) {
    ul {
      grid-template-columns: repeat(4, minmax(0, 1fr));
    }
  }
</style>
