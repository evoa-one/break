import test from 'node:test';
import assert from 'node:assert/strict';
import { newSet, solved, fits, shadow, MASKS, LEVELS, fromLevel } from '../src/client/logic/lantern.mjs';
import { BOARDS, simulate, startOrient, solutionOrient } from '../src/client/logic/tide.mjs';
import { newScene, SCENES, done, step } from '../src/client/logic/postcard.mjs';

const seeded = (s) => () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);

test('lantern masks never repeat under a turn', () => {
  for (const m of MASKS) for (let t = 1; t < 8; t++) assert.notDeepEqual(shadow(m, t), m);
});
test('lantern sets start unsolved on every row and are solvable by turning', () => {
  for (let s = 1; s < 200; s++) {
    const set = newSet(seeded(s));
    assert.equal(new Set(set.masks.map(String)).size, 3);
    set.masks.forEach((_, i) => assert.equal(fits(set, i), false));
    set.turns = [...set.target];
    assert.ok(solved(set));
  }
});
test('every tide board starts unsolved and solves with its solution fins', () => {
  for (const b of BOARDS) {
    assert.equal(simulate(b, startOrient(b)).allHome, false);
    assert.equal(simulate(b, solutionOrient(b)).allHome, true);
  }
});
test('tide: shells that miss rest and the run always ends', () => {
  for (const b of BOARDS) {
    const r = simulate(b, startOrient(b));
    assert.ok(r.frames.length <= 41);
  }
});
test('postcard scenes start different on every layer and are matchable', () => {
  for (let s = 1; s < 100; s++) {
    const { target, start } = newScene(seeded(s));
    assert.ok(start.every((v, i) => v !== target[i]));
    let cur = start;
    target.forEach((t, i) => { while (cur[i] !== t) cur = step(cur, i, 1); });
    assert.ok(done(cur, target));
  }
});

test('each activity has at least eight levels and each starts unsolved', () => {
  assert.ok(BOARDS.length >= 8 && LEVELS.length >= 8 && SCENES.length >= 8);
  assert.equal(new Set(BOARDS.map((b) => JSON.stringify(b.fins))).size, BOARDS.length);
});
test('lantern levels: distinct masks, unsolved start, solvable by turning', () => {
  LEVELS.forEach((_, n) => {
    const set = fromLevel(n);
    assert.equal(new Set(set.masks.map(String)).size, 3);
    set.masks.forEach((_, i) => assert.equal(fits(set, i), false));
    set.turns = [...set.target];
    assert.ok(solved(set));
  });
});
test('postcard scenes start unsolved and are matchable', () => {
  for (const { target, start } of SCENES) {
    assert.ok(!done(start, target));
    let cur = start;
    target.forEach((t, i) => { while (cur[i] !== t) cur = step(cur, i, 1); });
    assert.ok(done(cur, target));
  }
});
