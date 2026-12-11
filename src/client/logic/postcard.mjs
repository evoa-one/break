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

// Eight themed scenes; early ones start with some layers already matching, later ones differ on every layer.
const S = (target, off) => ({ target, start: target.map((t, i) => (t + off[i]) % VARIANTS) });
export const SCENES = [
  S([0, 0, 0, 0, 0], [0, 1, 0, 2, 0]),
  S([1, 0, 1, 1, 1], [2, 0, 0, 0, 3]),
  S([2, 1, 2, 3, 2], [1, 0, 3, 2, 0]),
  S([3, 2, 3, 0, 3], [0, 2, 1, 3, 1]),
  S([1, 3, 0, 2, 3], [2, 3, 1, 0, 2]),
  S([2, 0, 3, 1, 0], [3, 1, 2, 0, 1]),
  S([0, 2, 2, 3, 1], [1, 2, 3, 1, 2]),
  S([3, 1, 1, 2, 2], [2, 3, 1, 3, 2]),
];
