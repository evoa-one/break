// Postcard Layers: five layers (sky, sun or moon, far hills, near hills, foreground), four overlays each.
export const LAYERS = 5;
export const VARIANTS = 4;
export const matches = (a, b) => a.map((v, i) => v === b[i]);
export const done = (a, b) => a.every((v, i) => v === b[i]);
export const step = (state, layer, delta) => state.map((v, i) => (i === layer ? (v + delta + VARIANTS) % VARIANTS : v));
export function newScene(rng = Math.random) {
  const target = Array.from({ length: LAYERS }, () => Math.floor(rng() * VARIANTS));
  const start = target.map((t) => (t + 1 + Math.floor(rng() * (VARIANTS - 1))) % VARIANTS);
  return { target, start };
}
