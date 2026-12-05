/** Giải 3x3 bằng cubejs (thuật toán hai pha), kể cả khi tâm đã bị lớp giữa làm lệch. */
import Cube from "cubejs";
import "cubejs/lib/solve";
import { CubeNxN, FACES } from "../puzzles/cube/CubeNxN";
import { rotateState, unrotateMove } from "../puzzles/cube/rotations";
import { centerRotation } from "../puzzles/cube/validate";

let initialized = false;

export function solve3x3(state: number[]): string[] {
  const rotation = centerRotation(state);
  if (!rotation) throw new Error("Các ô tâm không đúng vị trí so với nhau.");

  const upright = rotateState(state, 3, rotation);
  if (upright.every((c, i) => c === Math.floor(i / 9))) return [];

  if (!initialized) {
    Cube.initSolver();
    initialized = true;
  }

  const solution = Cube.fromString(upright.map((c) => FACES[c]).join("")).solve(22);
  if (solution === null) throw new Error("Không tìm được lời giải cho trạng thái này.");

  const moves = solution.trim().split(/\s+/).filter(Boolean);
  const check = new CubeNxN(3);
  check.setState(upright);
  check.applySequence(moves);
  if (!check.isSolved()) throw new Error("Bộ giải trả về lời giải sai.");

  return moves.map((m) => unrotateMove(m, 3, rotation));
}
