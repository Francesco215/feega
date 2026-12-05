<script lang="ts">
  type Cohort = { week: string; installs: number; cells: { week: number; rate: number | null }[] };

  let { rows }: { rows: Cohort[] } = $props();

  const FULL = 100;
  const HEAT_MAX_MIX = 70;

  const heat = (rate: number | null) =>
    rate === null ? undefined : `background: color-mix(in srgb, var(--sx-accent) ${Math.round((rate / FULL) * HEAT_MAX_MIX)}%, transparent)`;
</script>

<div class="scroll"><table>
  <thead><tr><th>Cohort</th><th>Installs</th><th>+1 week</th><th>+2 weeks</th><th>+3 weeks</th><th>+4 weeks</th></tr></thead>
  <tbody>
    {#each rows as row (row.week)}
      <tr>
        <td>{row.week}</td><td>{row.installs}</td>
        {#each row.cells as cell (cell.week)}
          <td style={heat(cell.rate)}>{cell.rate === null ? '-' : `${cell.rate}%`}</td>
        {/each}
      </tr>
    {/each}
  </tbody>
</table></div>
