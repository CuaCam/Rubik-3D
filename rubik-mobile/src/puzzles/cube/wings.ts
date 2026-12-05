/** Mô hình 24 mảnh cạnh (wing) và 24 ô giữa của khối 4x4. */
import { CubeNxN, stickerLayout } from "./CubeNxN";

export interface PieceModel {
  /** Ô chính của từng vị trí. */
  slots: number[];
  /** Mã mảnh đang nằm ở từng vị trí (-1 nếu không tồn tại). */
  read(state: number[]): number[];
}

let wings: PieceModel | null = null;
let centers: PieceModel | null = null;

const kindIndices = (inner: number) =>
  stickerLayout(4)
    .map(({ position }, i) => ({ i, n: position.filter((v) => Math.abs(v) < 1.5).length }))
    .filter((s) => s.n === inner)
    .map((s) => s.i);

export function wingModel(): PieceModel {
  if (wings) return wings;

  const cube = new CubeNxN(4);
  const identity = Array.from({ length: 96 }, (_, i) => i);
  const moved = cube.getAvailableMoves().map((m) => {
    cube.setState(identity);
    cube.applyMove(m);
    return cube.getState();
  });

  const edges = kindIndices(1);
  // Mảnh cạnh không thể lật tại chỗ, nên quỹ đạo của một ô chứa đúng 1 ô mỗi vị trí.
  const orbit = new Set([edges[0]]);
  for (const source of orbit) {
    for (const state of moved) orbit.add(state.indexOf(source));
  }

  const layout = stickerLayout(4);
  const slots = [...orbit].sort((a, b) => a - b);
  const partner = slots.map(
    (i) => edges.find((j) => j !== i && layout[j].position.join() === layout[i].position.join())!
  );
  const color = (i: number) => Math.floor(i / 16);
  const homes = slots.map((i, k) => color(i) * 6 + color(partner[k]));

  wings = {
    slots,
    read: (state) => slots.map((i, k) => homes.indexOf(state[i] * 6 + state[partner[k]])),
  };
  return wings;
}

export function centerModel(): PieceModel {
  if (centers) return centers;
  const slots = kindIndices(2);
  centers = { slots, read: (state) => slots.map((i) => state[i]) };
  return centers;
}
