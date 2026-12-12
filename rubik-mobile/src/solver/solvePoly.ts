import { invertMove } from "../core/History";
import { PolyPuzzle, validatePoly, type PolySpec } from "../puzzles/poly/PolyPuzzle";
import { megaminxSpec } from "../puzzles/poly/megaminx";
import { pyraminxSpec } from "../puzzles/poly/pyraminx";
import { dinoSpec } from "../puzzles/poly/dino";
import { skewbSpec } from "../puzzles/poly/skewb";
import { bidirectional } from "./bidirectional";

export const POLY_SPECS: Record<PolySpec["id"], () => PolySpec> = {
  pyraminx: pyraminxSpec,
  master: () => pyraminxSpec(4),
  megaminx: megaminxSpec,
  skewb: skewbSpec,
  dino: dinoSpec,
};

/**
 * Pyraminx: giải phần lõi bằng các nước hai lớp (bỏ qua bốn đỉnh), sau đó xoay
 * từng đỉnh về đúng. Skewb: tìm kiếm hai chiều trên toàn bộ trạng thái.
 */
export function solvePoly(variant: PolySpec["id"], state: number[]): string[] {
  if (variant === "master" || variant === "megaminx") {
    // Số trạng thái quá lớn để tìm kiếm; gợi ý dựa trên lịch sử xoay trong app.
    throw new Error("Khối này chưa tự giải được từ thế bất kỳ; gợi ý chỉ dùng được với thế bạn đã xáo hoặc xoay trong app.");
  }
  const puzzle = new PolyPuzzle(POLY_SPECS[variant]());
  const error = validatePoly(puzzle, state);
  if (error) throw new Error(error);

  puzzle.setState(state);
  if (puzzle.isSolved()) return [];

  const { moves: spec } = puzzle.spec;
  const tipStickers = new Set(spec.filter((m) => variant === "pyraminx" && !m.big).flatMap((m) => m.select));
  const core = puzzle.solvedColors().map((_, i) => i).filter((i) => !tipStickers.has(i));
  const slot = new Map(core.map((old, i) => [old, i]));

  const searchMoves = puzzle
    .movePermutations()
    .filter(({ name }) => spec.find((m) => name.replace("'", "") === m.name)!.big || variant !== "pyraminx")
    .map(({ name, permutation }) => ({ name, permutation: core.map((old) => slot.get(permutation[old])!) }));
  const names = searchMoves.map((m) => m.name);
  const inverse = names.map((name) => names.indexOf(invertMove(name)));
  const solved = puzzle.solvedColors();

  const path = bidirectional(
    searchMoves, inverse,
    core.map((i) => state[i]), core.map((i) => solved[i])
  );
  if (!path) throw new Error("Không tìm được lời giải: trạng thái không thể có hoặc cách đích quá xa.");

  puzzle.applySequence(path);
  const solution = [...path];

  // Pyraminx: mỗi đỉnh chỉ cần 0, 1 hoặc 2 lần xoay (tức một nước ngược).
  for (const tip of spec.filter((m) => variant === "pyraminx" && !m.big)) {
    for (const move of ["", tip.name, `${tip.name}'`]) {
      const trial = new PolyPuzzle(puzzle.spec);
      trial.setState(puzzle.getState());
      if (move) trial.applyMove(move);
      if (tip.select.every((i) => trial.getState()[i] === solved[i])) {
        if (move) {
          puzzle.applyMove(move);
          solution.push(move);
        }
        break;
      }
    }
  }

  if (!puzzle.isSolved()) throw new Error("Bộ giải trả về lời giải sai.");
  return solution;
}
