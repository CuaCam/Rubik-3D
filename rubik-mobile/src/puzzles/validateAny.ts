import type { CubeNxN } from "./cube/CubeNxN";
import { validateState } from "./cube/validate";
import { validateFloppy } from "./floppy/Floppy";
import { PolyPuzzle, validatePoly } from "./poly/PolyPuzzle";
import { towerShapeOf, validateTower } from "./tower/Tower";

/** Kiểm tra một trạng thái nhập vào có hợp lệ với loại khối đang dùng. */
export function validateFor(cube: CubeNxN, state: number[]): string | null {
  if (cube.kind === "floppy") return validateFloppy(state);
  if (cube instanceof PolyPuzzle) return validatePoly(cube, state);
  if (cube.kind === "tower") return validateTower(towerShapeOf(cube.dims), state);
  return validateState(state, cube.size);
}
