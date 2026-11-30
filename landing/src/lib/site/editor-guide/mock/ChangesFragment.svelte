<script lang="ts">
  import './fragment.css';
</script>

<div class="fr">
  <div class="row field"><span class="grow">Button.jsx</span><span class="muted">1 file changed</span></div>
  <div class="diff mono">
    <span class="del">- rounded-md px-4</span>
    <span class="add">+ rounded-xl px-5</span>
    <span class="add">+ hover:bg-orange-700</span>
  </div>
  <div class="actions"><span>Open</span><span>Show diff</span><span>Revert</span></div>
</div>

<style>
  .diff {
    display: grid;
    gap: 2px;
  }

  .diff span {
    padding: 3px 8px;
    border-radius: 4px;
    white-space: nowrap;
  }

  .del {
    background: color-mix(in srgb, var(--ui-del) 16%, transparent);
    color: #ffa198;
  }

  .add {
    background: color-mix(in srgb, var(--ui-add) 16%, transparent);
    color: #7ee787;
  }

  .actions {
    display: flex;
    gap: 12px;
    padding: 0 8px;
    color: var(--ui-accent);
  }
</style>
