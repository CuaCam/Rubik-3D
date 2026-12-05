/**
 * Giải khối từ 4x4 trở lên, không tối ưu số nước:
 *  1. Góc (khối lẻ: cả cạnh giữa): mượn bộ giải 3x3, chỉ dùng lớp ngoài.
 *  2. Wing: các chu trình 3 mảnh (giao hoán tử), thêm một lớp trong nếu lẻ hoán vị.
 *  3. Ô giữa: các chu trình 3 ô, lần lượt từng loại.
 */
import { CubeNxN } from "../puzzles/cube/CubeNxN";
import { cornerSlots, permutationIsOdd, readCorners } from "../puzzles/cube/pieces";
import { bigModels, outerThree, type PieceModel } from "../puzzles/cube/wings";
import { rotateState, unrotateMove } from "../puzzles/cube/rotations";
import { centerRotation } from "../puzzles/cube/validate";
import { invertMove } from "../core/History";
import { solve3x3 } from "./solve3x3";
import { simplify } from "./simplify";

interface Cycle {
  /** Mảnh ở from[i] đi tới to[i]. */
  to: number[];
  from: number[];
  moves: string[];
}

const invertSequence = (moves: string[]) => [...moves].reverse().map(invertMove);

function buildCycles(size: number): Cycle[][] {
  const probe = new CubeNxN(size);
  const identity = probe.getState().map((_, i) => i);
  const moves = probe.getAvailableMoves();
  const run = (sequence: string[]) => {
    probe.setState(identity);
    probe.applySequence(sequence);
    return probe.getState();
  };
  const single = new Map(moves.map((m) => [m, run([m])]));
  const { wings, centers } = bigModels(size);
  const kinds = [...wings, ...centers].map((model, index) => ({
    model,
    // 3 mảnh wing = 6 ô đổi chỗ, 3 ô giữa = 3 ô.
    stickers: index < wings.length ? 6 : 3,
    found: new Map<string, Cycle>(),
    list: [] as Cycle[],
  }));

  const add = (kind: (typeof kinds)[number], cycle: Cycle) => {
    const key = cycle.to.map((t, i) => t * 24 + cycle.from[i]).sort((a, b) => a - b).join();
    if (kind.found.has(key)) return;
    kind.found.set(key, cycle);
    kind.list.push(cycle);
  };

  // Tìm các giao hoán tử [X Y X', Z] chỉ làm đổi đúng 3 mảnh cùng loại.
  const quarter = moves.filter((m) => !m.endsWith("2"));
  const parts: string[][] = quarter.map((m) => [m]);
  for (const x of quarter) {
    for (const y of quarter) {
      if (x.replace("'", "") !== y.replace("'", "")) parts.push([x, y, invertMove(x)]);
    }
  }

  for (const a of parts) {
    for (const z of quarter) {
      const sequence = [...a, z, ...invertSequence(a), invertMove(z)];
      const result = run(sequence);
      const changed = result.reduce((n, v, i) => n + Number(v !== i), 0);
      if (changed !== 6 && changed !== 3) continue;

      for (const kind of kinds) {
        if (kind.stickers !== changed) continue;
        const { slots } = kind.model;
        const to = slots.map((_, i) => i).filter((i) => result[slots[i]] !== slots[i]);
        if (to.length !== 3) continue;
        add(kind, { to, from: to.map((i) => slots.indexOf(result[slots[i]])), moves: sequence });
      }
    }
  }

  // Liên hợp bằng từng nước đơn để phủ mọi bộ ba (24·23·22/3 = 4048 chu trình).
  for (const kind of kinds) {
    const { slots } = kind.model;
    const maps = moves.map((m) => {
      const p = single.get(m)!;
      // Nước đi m đưa mảnh từ vị trí source[i] tới i.
      const source = slots.map((s) => slots.indexOf(p[s]));
      return { m, source };
    });

    for (let head = 0; head < kind.list.length && kind.list.length < 4048; head++) {
      const cycle = kind.list[head];
      for (const { m, source } of maps) {
        add(kind, {
          to: cycle.to.map((i) => source[i]),
          from: cycle.from.map((i) => source[i]),
          moves: [m, ...cycle.moves, invertMove(m)],
        });
      }
    }
  }

  return kinds.map((k) => k.list);
}

const cycleCache = new Map<number, Cycle[][]>();

/** Chọn dần chu trình đưa được nhiều mảnh về đúng chỗ nhất trên mỗi nước. */
function solvePieces(cube: CubeNxN, model: PieceModel, list: Cycle[], goal: number[]): string[] {
  const solution: string[] = [];
  let pieces = model.read(cube.getState());

  for (let guard = 0; pieces.some((p, i) => p !== goal[i]); guard++) {
    let best: Cycle | null = null;
    let bestScore = 0;

    for (const cycle of list) {
      let gain = 0;
      for (let k = 0; k < 3; k++) {
        const t = cycle.to[k];
        gain += Number(pieces[cycle.from[k]] === goal[t]) - Number(pieces[t] === goal[t]);
      }
      const score = gain / (cycle.moves.length + 6);
      if (score > bestScore) {
        bestScore = score;
        best = cycle;
      }
    }

    if (!best || guard > 80) throw new Error("Không tìm được lời giải.");

    cube.applySequence(best.moves);
    solution.push(...best.moves);
    pieces = model.read(cube.getState());
  }

  return solution;
}

/** Bước 1 của khối chẵn: dựng khối 3x3 có cùng các góc, cạnh đã giải. */
function solveCorners(state: number[], size: number): string[] {
  const corners = readCorners(state, size);
  if (typeof corners === "string") throw new Error(corners);

  const small = CubeNxN.solvedState(3);
  const small3 = cornerSlots(3);
  cornerSlots(size).forEach((slot, i) => slot.forEach((s, k) => (small[small3[i][k]] = state[s])));

  // Góc lẻ hoán vị thì đổi chỗ hai cạnh UF, UR cho khối 3x3 hợp lệ.
  if (permutationIsOdd(corners.pieces)) {
    [small[5], small[7]] = [small[7], small[5]];
    [small[10], small[19]] = [small[19], small[10]];
  }

  const solved = corners.pieces.every((p, i) => p === i && corners.twists[i] === 0);
  return solved ? [] : solve3x3(small);
}

/** Giải khối đã cầm đúng hướng (khối lẻ: tâm ở đúng chỗ). */
function solveUpright(size: number, state: number[]): string[] {
  const cube = new CubeNxN(size);
  cube.setState(state);
  if (cube.isSolved()) return [];

  let cycles = cycleCache.get(size);
  if (!cycles) cycleCache.set(size, (cycles = buildCycles(size)));

  const solved = CubeNxN.solvedState(size);
  const solution = size % 2 === 0 ? solveCorners(state, size) : solve3x3(outerThree(state));
  cube.applySequence(solution);

  const { wings, centers } = bigModels(size);
  for (const model of wings) {
    if (permutationIsOdd(model.read(cube.getState()))) {
      cube.applyMove(model.slice);
      solution.push(model.slice);
    }
  }

  [...wings, ...centers].forEach((model, i) => {
    solution.push(...solvePieces(cube, model, cycles[i], model.read(solved)));
  });

  if (!cube.isSolved()) throw new Error(`Bộ giải ${size}x${size} trả về lời giải sai.`);

  return simplify(solution);
}

export function solveBig(size: number, state: number[]): string[] {
  if (size % 2 === 0) return solveUpright(size, state);

  // Lớp giữa có thể đã làm lệch tâm: xoay cả khối về hướng chuẩn rồi đổi nước đi lại.
  const rotation = centerRotation(state, size);
  if (!rotation) throw new Error("Các ô tâm không đúng vị trí so với nhau.");

  return solveUpright(size, rotateState(state, size, rotation)).map((m) => unrotateMove(m, size, rotation));
}
