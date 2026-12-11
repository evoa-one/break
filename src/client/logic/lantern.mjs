// Lantern Match logic: 8-slot sleeves; the wall shows each sleeve's windows after turning.
export const SLOTS = 8;
// Asymmetric masks so no pattern repeats itself under a turn.
export const MASKS = [
  [1, 1, 0, 1, 0, 0, 1, 0], [1, 0, 1, 1, 0, 0, 0, 1], [1, 1, 1, 0, 0, 1, 0, 0],
  [1, 0, 0, 1, 1, 0, 1, 0], [1, 1, 0, 0, 1, 0, 1, 1], [1, 0, 1, 0, 0, 1, 1, 0],
  [1, 1, 1, 0, 0, 0, 0, 0], [1, 1, 0, 0, 1, 0, 0, 0], [1, 1, 1, 0, 1, 0, 0, 0], [1, 0, 1, 0, 0, 1, 0, 0],
];
export const mod = (n, m) => ((n % m) + m) % m;
export const shadow = (mask, turn) => mask.map((_, i) => mask[mod(i - turn, SLOTS)]);
export const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);

/** Three distinct masks, a hidden target turn per sleeve, and a start that differs from the target. */
export function newSet(rng = Math.random) {
  const pool = [...MASKS.keys()];
  const ids = [];
  while (ids.length < 3) ids.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
  const target = ids.map(() => Math.floor(rng() * SLOTS));
  const turns = target.map((t) => mod(t + 1 + Math.floor(rng() * (SLOTS - 1)), SLOTS));
  return { masks: ids.map((i) => MASKS[i]), shapes: ['circle', 'diamond', 'leaf'], target, turns };
}
export const fits = (set, i) => same(shadow(set.masks[i], set.turns[i]), shadow(set.masks[i], set.target[i]));
export const solved = (set) => set.masks.every((_, i) => fits(set, i));

// Eight fixed levels: three sleeves each, different masks and shapes, starts further from the target as levels go on.
const L = (ids, shapes, target, off) => ({ masks: ids.map((i) => MASKS[i]), shapes, target, turns: target.map((t, i) => mod(t + off[i], SLOTS)) });
export const LEVELS = [
  L([6, 1, 0], ['circle', 'diamond', 'leaf'], [1, 3, 0], [1, 7, 1]),
  L([7, 2, 3], ['leaf', 'circle', 'square'], [2, 5, 6], [2, 1, 7]),
  L([4, 8, 6], ['diamond', 'square', 'circle'], [4, 1, 7], [2, 6, 2]),
  L([9, 5, 7], ['square', 'leaf', 'diamond'], [0, 6, 3], [3, 5, 2]),
  L([2, 7, 8], ['circle', 'square', 'leaf'], [7, 2, 5], [3, 4, 3]),
  L([0, 9, 4], ['leaf', 'diamond', 'circle'], [3, 0, 6], [4, 3, 5]),
  L([5, 8, 1], ['diamond', 'circle', 'square'], [5, 4, 1], [4, 5, 4]),
  L([3, 6, 9], ['square', 'leaf', 'circle'], [6, 3, 2], [5, 4, 4]),
];
export const fromLevel = (n) => { const v = LEVELS[n]; return { masks: v.masks, shapes: v.shapes, target: [...v.target], turns: [...v.turns] }; };
