import { invertMove } from "../core/History";
import { Tower, towerShapeOf, validateTower } from "../puzzles/tower/Tower";
import type { Vec3 } from "../puzzles/cube/CubeNxN";
import { bidirectional } from "./bidirectional";
import { simplify } from "./simplify";

export function solveTower(dims: Vec3, state: number[]): string[] {
  const shape = towerShapeOf(dims);
  const error = validateTower(shape, state);
  if (error) throw new Error(error);

  const tower = new Tower(shape);
  tower.setState(state);
  if (tower.isSolved()) return [];

  const moves = tower.movePermutations();
  const names = moves.map((m) => m.name);
  const inverse = names.map((name) => names.indexOf(invertMove(name)));
  const solution = bidirectional(moves, inverse, state, tower.solvedColors());
  if (!solution) {
    throw new Error("Không tìm được lời giải: trạng thái không thể có hoặc cách đích quá xa.");
  }

  // Kiểm tra lại để loại trừ trùng mã băm.
  tower.applySequence(solution);
  if (!tower.isSolved()) throw new Error("Bộ giải trả về lời giải sai.");

  return simplify(solution);
}
