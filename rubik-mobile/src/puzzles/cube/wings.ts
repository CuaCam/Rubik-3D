/** Mô hình các mảnh cạnh (wing) và ô giữa của khối 4x4, 5x5. */
import { CubeNxN, stickerLayout } from "./CubeNxN";

export interface PieceModel {
  /** Ô chính của từng vị trí (24 vị trí). */
  slots: number[];
  /** Mã mảnh đang nằm ở từng vị trí (-1 nếu không tồn tại). */
  read(state: number[]): number[];
}

export interface BigModels {
  wings: PieceModel;
  /** Các loại ô giữa di chuyển được: 4x4 có một loại, 5x5 có hai. */
  centers: PieceModel[];
}

const cache = new Map<number, BigModels>();

export function bigModels(size: 4 | 5): BigModels {
  const cached = cache.get(size);
  if (cached) return cached;

  const layout = stickerLayout(size);
  const area = size * size;
  const h = (size - 1) / 2;
  /** Hai toạ độ trong mặt (trị tuyệt đối, tăng dần). */
  const inFace = layout.map(({ position }) => {
    const values = position.map(Math.abs).sort((a, b) => a - b);
    values.splice(values.lastIndexOf(h), 1);
    return values;
  });
  const where = (test: (a: number, b: number) => boolean) =>
    layout.map((_, i) => i).filter((i) => test(inFace[i][0], inFace[i][1]));

  // Wing: nằm trên cạnh, không phải góc và không phải cạnh giữa.
  const edges = where((a, b) => b === h && a < h && a > 0);
  const cube = new CubeNxN(size);
  const identity = layout.map((_, i) => i);
  const moved = cube.getAvailableMoves().map((m) => {
    cube.setState(identity);
    cube.applyMove(m);
    return cube.getState();
  });
  // Wing không thể lật tại chỗ, nên quỹ đạo của một ô chứa đúng 1 ô mỗi vị trí.
  const orbit = new Set([edges[0]]);
  for (const source of orbit) {
    for (const state of moved) orbit.add(state.indexOf(source));
  }
  const slots = [...orbit].sort((a, b) => a - b);
  const partner = slots.map(
    (i) => edges.find((j) => j !== i && layout[j].position.join() === layout[i].position.join())!
  );
  const homes = slots.map((i, k) => Math.floor(i / area) * 6 + Math.floor(partner[k] / area));

  const centerModel = (centerSlots: number[]): PieceModel => ({
    slots: centerSlots,
    read: (state) => centerSlots.map((i) => state[i]),
  });

  const models: BigModels = {
    wings: {
      slots,
      read: (state) => slots.map((i, k) => homes.indexOf(state[i] * 6 + state[partner[k]])),
    },
    centers: [
      // Ô giữa chéo góc.
      centerModel(where((a, b) => a === b && b < h && a > 0)),
      // Ô giữa kề tâm (chỉ có ở 5x5).
      ...(size === 5 ? [centerModel(where((a, b) => a === 0 && b > 0 && b < h))] : []),
    ],
  };
  cache.set(size, models);
  return models;
}

/** Khối 3x3 tạo từ góc, cạnh giữa và tâm của khối 5x5. */
export function outerThree(state: number[]): number[] {
  return CubeNxN.solvedState(3).map((_, i) => {
    const face = Math.floor(i / 9);
    return state[face * 25 + Math.floor((i % 9) / 3) * 10 + (i % 3) * 2];
  });
}
