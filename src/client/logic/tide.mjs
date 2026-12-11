// Tide Tray logic. Directions: 0 up, 1 right, 2 down, 3 left. Cells are [x, y], y grows downward.
const D = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const key = (x, y) => `${x},${y}`;

// fins[i].sol is the solving direction; start is derived so a board never opens solved.
const B = (w, h, rocks, fins, shells, pockets) => ({
  w, h, rocks, shells, pockets,
  fins: fins.map(([x, y, sol], i) => ({ x, y, sol, start: (sol + 1 + (i % 3)) % 4 })),
});
export const BOARDS = [
  B(5, 3, [[3, 0], [3, 2]], [[0, 0, 1], [1, 0, 1], [2, 0, 2], [2, 1, 1], [3, 1, 1], [1, 2, 0]], [[0, 0, 0]], [[4, 1, 0]]),
  B(5, 4, [[2, 0], [4, 1]],
    [[0, 0, 1], [1, 0, 2], [1, 1, 1], [2, 1, 1], [3, 1, 0], [3, 0, 1], [0, 3, 1], [1, 3, 1], [2, 3, 0], [2, 2, 1], [3, 2, 1], [4, 2, 2]],
    [[0, 0, 0], [0, 3, 1]], [[4, 0, 0], [4, 3, 1]]),
  B(6, 4, [[5, 1], [1, 2]],
    [[0, 1, 1], [1, 1, 1], [2, 1, 1], [3, 1, 2], [3, 2, 1], [4, 2, 1], [0, 0, 1], [1, 0, 1], [2, 0, 1], [3, 0, 1], [4, 0, 1], [4, 3, 0]],
    [[0, 1, 0], [0, 0, 1]], [[5, 2, 0], [5, 0, 1]]),
  B(6, 4, [[2,1],[1,2]], [[0,0,1],[1,0,1],[2,0,1],[3,0,2],[4,0,3],[1,1,3],[3,1,2],[0,2,0],[3,2,1],[0,3,3]], [[0,0,0]], [[4,2,0]]),
  B(5, 5, [[1,1],[3,3]], [[0,0,3],[2,0,1],[3,0,1],[4,0,2],[0,2,1],[1,2,1],[2,2,1],[3,2,1],[1,3,2],[4,3,3],[1,4,1],[4,4,2]], [[0,2,0],[2,0,1]], [[4,2,0],[4,1,1]]),
  B(6, 5, [[1,1],[2,3],[3,4]], [[0,0,2],[1,0,2],[2,0,1],[3,0,1],[4,0,1],[5,0,2],[0,1,2],[4,1,1],[5,1,2],[0,2,1],[1,2,1],[2,2,1],[3,2,1],[4,2,2],[5,2,2],[1,3,3],[4,4,1]], [[0,0,0],[2,0,1]], [[4,3,0],[5,3,1]]),
  B(6, 6, [[2,2],[1,3],[4,1]], [[0,0,1],[1,0,1],[2,0,1],[3,0,2],[5,0,2],[0,1,1],[1,1,3],[2,1,2],[5,1,2],[5,2,2],[0,3,0],[4,3,3],[5,3,3],[3,4,0],[0,5,1],[1,5,1],[2,5,1],[3,5,1],[4,5,0]], [[0,0,0],[5,0,1],[0,5,0]], [[3,1,0],[3,3,1],[4,4,0]]),
  B(7, 5, [[2,3],[5,3],[1,2]], [[3,0,2],[4,0,0],[5,0,1],[6,0,2],[0,1,1],[1,1,1],[2,1,1],[3,1,1],[6,1,2],[0,2,0],[2,2,2],[4,2,3],[6,2,3],[0,3,0],[3,3,0],[0,4,0],[3,4,0],[4,4,3],[5,4,3],[6,4,3]], [[0,4,0],[6,4,1],[6,0,0]], [[4,1,0],[3,2,1],[5,2,0]]),
];

export const startOrient = (b) => b.fins.map((f) => f.start);
export const solutionOrient = (b) => b.fins.map((f) => f.sol);

/** Runs the tide. Returns frames (shell positions per step) and which shells ended in their own pocket. */
export function simulate(b, orient, maxSteps = 40) {
  const fin = new Map(b.fins.map((f, i) => [key(f.x, f.y), orient[i]]));
  const rocks = new Set(b.rocks.map(([x, y]) => key(x, y)));
  const pos = b.shells.map(([x, y]) => [x, y]);
  const rest = pos.map(() => false);
  const frames = [pos.map((p) => [...p])];
  for (let s = 0; s < maxSteps && rest.includes(false); s++) {
    const taken = new Set(pos.map(([x, y]) => key(x, y)));
    pos.forEach((p, i) => {
      if (rest[i]) return;
      const d = fin.get(key(p[0], p[1]));
      if (d === undefined) { rest[i] = true; return; }
      const nx = p[0] + D[d][0], ny = p[1] + D[d][1];
      if (nx < 0 || ny < 0 || nx >= b.w || ny >= b.h || rocks.has(key(nx, ny)) || taken.has(key(nx, ny))) { rest[i] = true; return; }
      taken.delete(key(p[0], p[1])); taken.add(key(nx, ny));
      p[0] = nx; p[1] = ny;
    });
    frames.push(pos.map((p) => [...p]));
  }
  const last = frames[frames.length - 1];
  const home = b.shells.map(([, , c], i) => b.pockets.some(([px, py, pc]) => pc === c && px === last[i][0] && py === last[i][1]));
  return { frames, home, allHome: home.every(Boolean) };
}
