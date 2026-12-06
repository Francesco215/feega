<script lang="ts">
  import { eventAttrs } from '../analytics/attrs';
  import { DESKTOP_FILES } from './thanks';
  import { thanksPath } from './path';
  import { THANKS_PAGE } from './thanks-copy';
</script>

<h2>{THANKS_PAGE.pickTitle}</h2>
<p class="lead">{THANKS_PAGE.pickLead}</p>
<ul class="systems">
  {#each DESKTOP_FILES as file (file.target)}
    <li class="system">
      <a class="install" href={thanksPath(file.target)} data-sveltekit-reload {...eventAttrs('download_click', { target: file.target, place: 'thanks_picker' })}>{file.label}</a>
    </li>
  {/each}
</ul>

<style>
  h2 {
    margin: 56px 0 16px;
    font-size: 28px;
    letter-spacing: -0.04em;
  }

  .lead {
    margin: 0 0 16px;
    font-size: 18px;
    opacity: 0.7;
  }

  .systems {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 12px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .system {
    padding: 16px;
    border: 1px solid var(--site-line);
    border-radius: var(--ui-radius-md, 6px);
    background: #000;
  }

  .install {
    display: inline-block;
    padding: 8px 18px;
    border-radius: 999px;
    background: #fff;
    color: #000;
    font-weight: 600;
    text-decoration: none;
  }

  .install:hover {
    opacity: 0.85;
  }

  @media (min-width: 810px) {
    .systems {
      grid-template-columns: repeat(2, 1fr);
    }
  }
</style>
