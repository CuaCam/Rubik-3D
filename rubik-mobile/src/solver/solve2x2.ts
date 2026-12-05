/**
 * Giải tối ưu khối 2x2: giữ cố định góc DBL, chỉ xoay U, R, F.
 * Bảng khoảng cách của toàn bộ 3.674.160 trạng thái được tạo bằng BFS.
 */
import { CubeNxN } from "../puzzles/cube/CubeNxN";
import { cornerSlots, readCorners, type CornerState } from "../puzzles/cube/pieces";
import { ROTATIONS, rotateState, unrotateMove } from "../puzzles/cube/rotations";

const MOVES = ["U", "U'", "U2", "R", "R'", "R2", "F", "F'", "F2"];
const PERMS = 5040;
const TWISTS = 729;

function build() {
  const identity = Array.from({ length: 24 }, (_, i) => i);
  const slots = cornerSlots(2);
  // Góc DBL không bị U, R, F tác động.
  const probe = new CubeNxN(2);
  const permutations = MOVES.map((m) => {
    probe.setState(identity);
    probe.applyMove(m);
    return probe.getState();
  });
  const fixed = slots.findIndex((s) => permutations.every((p) => s.every((i) => p[i] === i)));
  const free = [0, 1, 2, 3, 4, 5, 6, 7].filter((i) => i !== fixed);

  const actions = permutations.map((p) =>
    free.map((slot) => {
      const source = p[slots[slot][0]];
      const from = slots.findIndex((s) => s.includes(source));
      return { from: free.indexOf(from), shift: slots[from].indexOf(source) };
    })
  );

  const rank = (p: number[]) => {
    let r = 0;
    for (let i = 0; i < 7; i++) {
      let smaller = 0;
      for (let j = i + 1; j < 7; j++) if (p[j] < p[i]) smaller++;
      r = r * (7 - i) + smaller;
    }
    return r;
  };
  const unrank = (r: number) => {
    const digits: number[] = [];
    for (let base = 1; base <= 7; base++) {
      digits.unshift(r % base);
      r = Math.floor(r / base);
    }
    const pool = [0, 1, 2, 3, 4, 5, 6];
    return digits.map((d) => pool.splice(d, 1)[0]);
  };
  const packTwist = (t: number[]) => t.slice(0, 6).reduce((a, v) => a * 3 + v, 0);
  const unpackTwist = (n: number) => {
    const t = new Array<number>(7);
    let sum = 0;
    for (let i = 5; i >= 0; i--) {
      t[i] = n % 3;
      sum += t[i];
      n = Math.floor(n / 3);
    }
    t[6] = (3 - (sum % 3)) % 3;
    return t;
  };

  const permMove = new Uint16Array(PERMS * 9);
  for (let r = 0; r < PERMS; r++) {
    const p = unrank(r);
    actions.forEach((a, m) => (permMove[r * 9 + m] = rank(a.map((x) => p[x.from]))));
  }
  const twistMove = new Uint16Array(TWISTS * 9);
  for (let n = 0; n < TWISTS; n++) {
    const t = unpackTwist(n);
    actions.forEach((a, m) => (twistMove[n * 9 + m] = packTwist(a.map((x) => (t[x.from] - x.shift + 3) % 3))));
  }

  const next = (s: number, m: number) =>
    permMove[Math.floor(s / TWISTS) * 9 + m] * TWISTS + twistMove[(s % TWISTS) * 9 + m];

  const depth = new Uint8Array(PERMS * TWISTS).fill(255);
  const queue = new Int32Array(PERMS * TWISTS);
  depth[0] = 0;
  for (let head = 0, tail = 1; head < tail; head++) {
    const s = queue[head];
    for (let m = 0; m < 9; m++) {
      const n = next(s, m);
      if (depth[n] === 255) {
        depth[n] = depth[s] + 1;
        queue[tail++] = n;
      }
    }
  }

  const encode = (c: CornerState) =>
    rank(free.map((s) => free.indexOf(c.pieces[s]))) * TWISTS + packTwist(free.map((s) => c.twists[s]));

  return { fixed, depth, next, encode };
}

let tables: ReturnType<typeof build> | null = null;

export function solve2x2(state: number[]): string[] {
  tables ??= build();
  const { fixed, depth, next, encode } = tables;

  // Chọn hướng cầm khối sao cho góc DBL nằm đúng chỗ.
  for (const rotation of ROTATIONS) {
    const corners = readCorners(rotateState(state, 2, rotation), 2);
    if (typeof corners === "string") throw new Error(corners);
    if (corners.pieces[fixed] !== fixed || corners.twists[fixed] !== 0) continue;

    let s = encode(corners);
    const solution: string[] = [];
    while (depth[s] > 0) {
      const m = MOVES.findIndex((_, i) => depth[next(s, i)] === depth[s] - 1);
      s = next(s, m);
      solution.push(unrotateMove(MOVES[m], 2, rotation));
    }
    return solution;
  }

  throw new Error("Trạng thái 2x2 không hợp lệ.");
}
