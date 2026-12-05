/** Điểm vào chung của các bộ giải. Thêm loại khối mới: thêm vào bảng dưới. */
import { validateState } from "../puzzles/cube/validate";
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

export function solve(size: number, state: number[]): string[] {
  const error = validateState(state, size);
  if (error) throw new Error(error);
  if (!SOLVERS[size]) throw new Error("Chưa có bộ giải cho loại khối này.");
  return SOLVERS[size](state);
}
