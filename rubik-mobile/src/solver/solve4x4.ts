/**
 * Giải 4x4 theo ba bước, không tối ưu số nước:
 *  1. Góc: mượn bộ giải 3x3 (chỉ dùng lớp ngoài).
 *  2. Cạnh: các chu trình 3 mảnh (giao hoán tử), thêm một lớp trong nếu lẻ hoán vị.
 *  3. Ô giữa: các chu trình 3 ô.
 */
import { CubeNxN } from "../puzzles/cube/CubeNxN";
import { cornerSlots, permutationIsOdd, readCorners } from "../puzzles/cube/pieces";
import { centerModel, wingModel, type PieceModel } from "../puzzles/cube/wings";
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

function buildCycles(): { wings: Cycle[]; centers: Cycle[] } {
  const probe = new CubeNxN(4);
  const identity = Array.from({ length: 96 }, (_, i) => i);
  const moves = probe.getAvailableMoves();
  const run = (sequence: string[]) => {
    probe.setState(identity);
    probe.applySequence(sequence);
    return probe.getState();
  };
  const single = new Map(moves.map((m) => [m, run([m])]));
  const models = [wingModel(), centerModel()];
  const kinds = models.map((model) => {
    const found = new Map<string, Cycle>();
    return { model, found, list: [] as Cycle[] };
  });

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
      // 3 mảnh cạnh = 6 ô, 3 ô giữa = 3 ô.
      if (changed !== 6 && changed !== 3) continue;

      const kind = kinds[changed === 6 ? 0 : 1];
      const { slots } = kind.model;
      const to = slots.map((_, i) => i).filter((i) => result[slots[i]] !== slots[i]);
      if (to.length !== 3) continue;
      add(kind, { to, from: to.map((i) => slots.indexOf(result[slots[i]])), moves: sequence });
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

  return { wings: kinds[0].list, centers: kinds[1].list };
}

let cycles: ReturnType<typeof buildCycles> | null = null;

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

    if (!best || guard > 60) throw new Error("Không tìm được lời giải 4x4.");

    cube.applySequence(best.moves);
    solution.push(...best.moves);
    pieces = model.read(cube.getState());
  }

  return solution;
}

/** Bước 1: dựng khối 3x3 có cùng các góc, cạnh đã giải. */
function solveCorners(state: number[]): string[] {
  const corners = readCorners(state, 4);
  if (typeof corners === "string") throw new Error(corners);

  const small = CubeNxN.solvedState(3);
  const small3 = cornerSlots(3);
  cornerSlots(4).forEach((slot, i) => slot.forEach((s, k) => (small[small3[i][k]] = state[s])));

  // Góc lẻ hoán vị thì đổi chỗ hai cạnh UF, UR cho khối 3x3 hợp lệ.
  if (permutationIsOdd(corners.pieces)) {
    [small[5], small[7]] = [small[7], small[5]];
    [small[10], small[19]] = [small[19], small[10]];
  }

  const solved = corners.pieces.every((p, i) => p === i && corners.twists[i] === 0);
  return solved ? [] : solve3x3(small);
}

export function solve4x4(state: number[]): string[] {
  const cube = new CubeNxN(4);
  cube.setState(state);
  if (cube.isSolved()) return [];

  cycles ??= buildCycles();
  const solved = CubeNxN.solvedState(4);
  const solution = solveCorners(state);
  cube.applySequence(solution);

  const wings = wingModel();
  if (permutationIsOdd(wings.read(cube.getState()))) {
    cube.applyMove("2R");
    solution.push("2R");
  }

  solution.push(...solvePieces(cube, wings, cycles.wings, wings.read(solved)));
  const centers = centerModel();
  solution.push(...solvePieces(cube, centers, cycles.centers, centers.read(solved)));

  if (!cube.isSolved()) throw new Error("Bộ giải 4x4 trả về lời giải sai.");

  return simplify(solution);
}
