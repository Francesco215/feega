<script lang="ts">
  import { onMount } from 'svelte';
  import { frameDue, lightAt, noise, toneOf } from '$lib/app/hero-glow';

  const GLOW_STEP = 6;
  const CELL_W = 9;
  const CELL_H = 16;
  const FONT = '600 13px ui-monospace, Menlo, monospace';
  const RAMP = ' .:-=+xX8S#@';
  const TIME_SCALE = 0.0006;

  let host: HTMLDivElement;
  let canvas: HTMLCanvasElement;

  onMount(() => {
    const ctx = canvas.getContext('2d');
    const field = document.createElement('canvas');
    const fctx = field.getContext('2d');
    if (!ctx || !fctx) {
      return;
    }

    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let w = 0;
    let h = 0;
    let visible = true;
    let last = -Infinity;
    let raf = 0;

    const resize = () => {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      w = host.clientWidth;
      h = host.clientHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      field.width = Math.ceil(w / GLOW_STEP);
      field.height = Math.ceil(h / GLOW_STEP);
    };

    const draw = (now: number) => {
      const t = now * TIME_SCALE;
      const view = { width: w, height: h };
      const image = fctx.createImageData(field.width, field.height);
      for (let y = 0; y < field.height; y++) {
        for (let x = 0; x < field.width; x++) {
          const { level, hole } = lightAt((x + 0.5) / field.width, (y + 0.5) / field.height, t, view);
          const tone = toneOf(level, hole);
          const i = (y * field.width + x) * 4;
          image.data[i] = tone[0];
          image.data[i + 1] = tone[1];
          image.data[i + 2] = tone[2];
          image.data[i + 3] = 255;
        }
      }
      fctx.putImageData(image, 0, 0);

      ctx.filter = 'blur(40px)';
      ctx.drawImage(field, 0, 0, w, h);
      ctx.filter = 'none';

      ctx.font = FONT;
      ctx.textBaseline = 'top';
      const cols = Math.ceil(w / CELL_W);
      const rows = Math.ceil(h / CELL_H);
      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
          const { level } = lightAt((col + 0.5) / cols, (row + 0.5) / rows, t, view);
          const shown = level * (0.6 + 0.6 * noise(col * 0.21 + t * 2, row * 0.27 - t));
          if (shown < 0.12) {
            continue;
          }
          const [r, g, b] = toneOf(Math.min(1.1, shown + 0.3), 0);
          ctx.fillStyle = `rgba(${r | 0}, ${g | 0}, ${b | 0}, ${0.08 + shown * 0.28})`;
          ctx.fillText(RAMP[Math.min(RAMP.length - 1, Math.floor(shown * RAMP.length))], col * CELL_W, row * CELL_H);
        }
      }
    };

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (!visible || document.hidden || !frameDue(last, now)) {
        return;
      }
      last = now;
      draw(now);
    };

    const sized = new ResizeObserver(() => {
      resize();
      draw(performance.now());
    });
    const seen = new IntersectionObserver(([entry]) => (visible = entry.isIntersecting));
    sized.observe(host);
    seen.observe(host);
    resize();
    draw(performance.now());
    if (!still) {
      raf = requestAnimationFrame(loop);
    }

    return () => {
      cancelAnimationFrame(raf);
      sized.disconnect();
      seen.disconnect();
    };
  });
</script>

<div class="glow" bind:this={host} aria-hidden="true">
  <canvas bind:this={canvas}></canvas>
</div>

<style>
  .glow {
    position: absolute;
    top: -40px;
    left: 50%;
    width: 100cqw;
    height: 520px;
    transform: translateX(-50%);
    overflow: hidden;
    pointer-events: none;
    mask-image: linear-gradient(to bottom, black 55%, transparent), linear-gradient(to right, transparent, black 14%, black 86%, transparent);
    mask-composite: intersect;
    -webkit-mask-composite: source-in;
    opacity: 0.85;
  }

  canvas {
    display: block;
    width: 100%;
    height: 100%;
    filter: blur(2px) saturate(1.1);
  }
</style>
