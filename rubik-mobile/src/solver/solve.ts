/** Điểm vào chung của các bộ giải. Thêm loại khối mới: thêm vào bảng dưới. */
import type { CubeKind, Vec3 } from "../puzzles/cube/CubeNxN";
import type { PolySpec } from "../puzzles/poly/PolyPuzzle";
import { solvePoly } from "./solvePoly";
import { solveTower } from "./solveTower";
import { solveFloppy } from "../puzzles/floppy/Floppy";
import { validateState } from "../puzzles/cube/validate";
import { shortSearch } from "./shortSearch";
import { solve2x2 } from "./solve2x2";
import { solve3x3 } from "./solve3x3";
import { solveBig } from "./solveBig";

const SOLVERS: Record<number, (state: number[]) => string[]> = {
  2: solve2x2,
  3: solve3x3,
  4: (state) => solveBig(4, state),
  5: (state) => solveBig(5, state),
  6: (state) => solveBig(6, state),
  7: (state) => solveBig(7, state),
};

export function solve(size: number, state: number[], kind: CubeKind = "cube", dims?: Vec3, variant?: string): string[] {
  if (kind === "poly") return solvePoly(variant as PolySpec["id"], state);
  if (kind === "tower") return solveTower(dims!, state);
  if (kind === "floppy") return solveFloppy(state);

  const error = validateState(state, size);
  if (error) throw new Error(error);
  if (!SOLVERS[size]) throw new Error("Chưa có bộ giải cho loại khối này.");

  // 2x2 đã giải tối ưu; khối lớn hơn thử tìm lời giải rất ngắn trước.
  if (size >= 3) {
    const short = shortSearch(size, state);
    if (short) return short;
  }
  return SOLVERS[size](state);
}
