// Lantern Match logic: 8-slot sleeves; the wall shows each sleeve's windows after turning.
export const SLOTS = 8;
// Asymmetric masks so no pattern repeats itself under a turn.
export const MASKS = [
  [1, 1, 0, 1, 0, 0, 1, 0], [1, 0, 1, 1, 0, 0, 0, 1], [1, 1, 1, 0, 0, 1, 0, 0],
  [1, 0, 0, 1, 1, 0, 1, 0], [1, 1, 0, 0, 1, 0, 1, 1], [1, 0, 1, 0, 0, 1, 1, 0],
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
  return { masks: ids.map((i) => MASKS[i]), target, turns };
}
export const fits = (set, i) => same(shadow(set.masks[i], set.turns[i]), shadow(set.masks[i], set.target[i]));
export const solved = (set) => set.masks.every((_, i) => fits(set, i));
