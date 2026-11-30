<script lang="ts">
  import './fragment.css';

  const USES = ['Hero.jsx', 'Pricing.jsx', 'Footer.jsx'];
</script>

<div class="fr">
  <div class="seg field">
    <span class="opt on">This element ×3</span>
    <span class="opt muted">All .btn</span>
  </div>
  <div class="row field"><span class="grow">Edits 3 instances</span><span class="muted">Detach</span></div>
  <ul class="uses">
    {#each USES as file (file)}<li><span class="dot"></span>{file}</li>{/each}
  </ul>
</div>

<style>
  .uses {
    padding: 2px 8px 0;
    color: var(--ui-text-2);
  }

  .uses li {
    display: flex;
    align-items: center;
    gap: 8px;
    height: 20px;
  }

  .uses .dot {
    color: var(--ui-accent);
  }
</style>
