<script lang="ts">
  import './fragment.css';

  const STATES = [
    { name: 'Default', styled: false, picked: false },
    { name: 'Hover', styled: true, picked: true },
    { name: 'Focus visible', styled: true, picked: false },
    { name: 'Disabled', styled: false, picked: false }
  ];
</script>

<div class="fr">
  <div class="buttons">
    <span class="btn">Buy</span>
    <span class="btn hover">Buy</span>
    <span class="btn off">Buy</span>
  </div>
  <ul>
    {#each STATES as state (state.name)}
      <li class="row" class:on={state.picked}><span class="grow">{state.name}</span>{#if state.styled}<span class="dot"></span>{/if}</li>
    {/each}
  </ul>
</div>

<style>
  .buttons {
    display: flex;
    gap: 8px;
    justify-content: center;
    padding: 2px 0 4px;
  }

  .btn {
    padding: 4px 12px;
    border-radius: 6px;
    background: var(--brand);
    color: #fff;
  }

  .btn.hover {
    background: var(--brand-strong);
    outline: 1px solid var(--ui-accent);
    outline-offset: 2px;
  }

  .btn.off {
    opacity: 0.4;
  }

  .row {
    height: 24px;
  }
</style>
