<script lang="ts">
  import './fragment.css';

  const DEVICES = [
    { name: 'Desktop', width: 22, picked: false },
    { name: 'Tablet', width: 15, picked: true },
    { name: 'Phone', width: 9, picked: false }
  ];
</script>

<div class="fr">
  <div class="seg field">
    {#each DEVICES as device (device.name)}
      <span class="opt device" class:on={device.picked}><span class="screen" style:width="{device.width}px"></span>{device.name}</span>
    {/each}
  </div>
  <div class="row field"><span class="muted">Padding</span><span class="grow end">28</span><span class="tag mono">md</span></div>
  <div class="row field"><span class="muted">Gap</span><span class="grow end">16</span></div>
</div>

<style>
  .device {
    display: grid;
    justify-items: center;
    gap: 4px;
    padding-top: 6px;
  }

  .screen {
    height: 12px;
    border: 1.5px solid currentColor;
    border-radius: 2px;
  }

  .tag {
    padding: 1px 5px;
    border-radius: 4px;
    background: var(--ui-accent);
    color: #fff;
  }
</style>
