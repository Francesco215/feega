export const GLOW_FPS = 14;

const HOLE = 0.2;
const RING_WIDTH = 0.022;
const DISK_THICKNESS = 0.03;
const DISK_LENGTH = 1.35;
const CENTER_Y = 0.42;
const SIZE = 0.72;

export type View = { width: number; height: number };
export type Light = { level: number; hole: number };

const gauss = (d: number, s: number) => Math.exp(-(d * d) / (2 * s * s));

function hash(x: number, y: number) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

export function noise(x: number, y: number) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi);
  const b = hash(xi + 1, yi);
  const c = hash(xi, yi + 1);
  const d = hash(xi + 1, yi + 1);

  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

export const frameDue = (last: number, now: number) => now - last >= 1000 / GLOW_FPS - 0.5;

export function lightAt(nx: number, ny: number, t: number, view: View): Light {
  const x = ((nx - 0.5) * (view.width / view.height)) / SIZE;
  const y = (ny - CENTER_Y) / SIZE;
  const r = Math.hypot(x, y);

  const swirl = noise(x * 9 - t * 1.4, y * 30) * 0.5 + noise(x * 22 + t * 0.8, y * 60) * 0.5;
  const along = Math.max(0, 1 - Math.abs(x) / DISK_LENGTH);
  const disk = gauss(y, DISK_THICKNESS * (0.55 + 0.6 * along)) * Math.pow(along, 0.8) * (0.55 + 0.6 * swirl);

  const ring = gauss(r - HOLE * 1.08, RING_WIDTH) * (0.85 + 0.15 * Math.sin(Math.atan2(y, x) * 2 + t));
  const lensed = gauss(r - HOLE * 1.35, RING_WIDTH * 2.2) * 0.55 * (Math.abs(y) > DISK_THICKNESS ? 1 : 0.2);
  const halo = gauss(r - HOLE * 1.2, 0.22) * 0.32;

  const hole = Math.min(1, Math.max(0, (HOLE - r) / 0.02 + 0.5));
  const front = gauss(y, DISK_THICKNESS * 0.9);
  const level = Math.min(1.2, disk * (1 - hole * (1 - front)) + (ring + lensed + halo) * (1 - hole * 0.9));

  return { level, hole };
}

const BACKGROUND = [26, 5, 3];
const CENTER = [22, 4, 3];
const STOPS: [number, number[] | null][] = [
  [0, null],
  [0.45, [255, 81, 0]],
  [0.8, [255, 138, 61]],
  [1.1, [255, 236, 214]]
];

export function toneOf(level: number, hole: number): number[] {
  const base = BACKGROUND.map((v, c) => v + (CENTER[c] - v) * hole);
  const stops = STOPS.map(([at, colour]) => [at, colour ?? base] as const);
  const upper = stops.findIndex(([at]) => at >= level);
  if (upper === 0) {
    return base;
  }
  if (upper < 0) {
    return [...stops[stops.length - 1][1]];
  }

  const [a, from] = stops[upper - 1];
  const [b, to] = stops[upper];
  const k = (level - a) / (b - a);

  return from.map((v, c) => v + (to[c] - v) * k);
}
