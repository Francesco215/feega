<script lang="ts">
  import './fragment.css';

  const TONES = ['primary', 'ghost'];
  const SIZES = ['sm', 'md'];
</script>

<div class="fr">
  <div class="row field"><span class="muted">variant</span><span class="grow end">primary</span></div>
  <div class="row field"><span class="muted">size</span><span class="grow end">md</span></div>
  <div class="grid">
    {#each TONES as tone (tone)}
      {#each SIZES as size (size)}
        <span class="cell"><span class="btn {tone} {size}">Save</span></span>
      {/each}
    {/each}
  </div>
</div>

<style>
  .grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 4px;
  }

  .cell {
    display: grid;
    place-items: center;
    height: 32px;
    border: 1px dashed var(--ui-divider);
    border-radius: 6px;
  }

  .btn {
    border-radius: 6px;
    color: #fff;
  }

  .primary {
    background: var(--brand);
  }

  .ghost {
    border: 1px solid #4b5563;
  }

  .sm {
    padding: 2px 8px;
    font-size: 10px;
  }

  .md {
    padding: 4px 12px;
  }
</style>
