/** Mô hình các mảnh cạnh (wing) và ô giữa di chuyển được của khối từ 4x4. */
import { CubeNxN, stickerLayout } from "./CubeNxN";

export interface PieceModel {
  /** Ô chính của từng vị trí (24 vị trí). */
  slots: number[];
  /** Mã mảnh đang nằm ở từng vị trí (-1 nếu không tồn tại). */
  read(state: number[]): number[];
}

export interface WingModel extends PieceModel {
  /** Lớp trong dùng để đổi tính chẵn lẻ của riêng loại wing này. */
  slice: string;
}

export interface BigModels {
  wings: WingModel[];
  centers: PieceModel[];
}

const cache = new Map<number, BigModels>();

export function bigModels(size: number): BigModels {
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

  const cube = new CubeNxN(size);
  const identity = layout.map((_, i) => i);
  const moved = cube.getAvailableMoves().map((m) => {
    cube.setState(identity);
    cube.applyMove(m);
    return cube.getState();
  });
  const orbitOf = (start: number) => {
    const orbit = new Set([start]);
    for (const source of orbit) {
      for (const state of moved) orbit.add(state.indexOf(source));
    }
    return [...orbit].sort((a, b) => a - b);
  };

  const wings: WingModel[] = [];
  const centers: PieceModel[] = [];
  const seen = new Set<number>();

  layout.forEach((_, start) => {
    const [a, b] = inFace[start];
    // Bỏ qua góc, cạnh giữa, tâm cố định.
    const isWing = b === h && a > 0 && a < h;
    const isCenter = b < h && b > 0;
    if (seen.has(start) || (!isWing && !isCenter)) return;

    const slots = orbitOf(start);
    slots.forEach((i) => seen.add(i));

    if (isCenter) {
      centers.push({ slots, read: (state) => slots.map((i) => state[i]) });
      return;
    }

    // Wing không thể lật tại chỗ: quỹ đạo của một ô chứa đúng 1 ô mỗi vị trí,
    // ô còn lại của mảnh thuộc quỹ đạo đối ứng.
    const partner = slots.map((i) =>
      layout.findIndex((s, j) => j !== i && s.position.join() === layout[i].position.join())
    );
    partner.forEach((i) => seen.add(i));
    const homes = slots.map((i, k) => Math.floor(i / area) * 6 + Math.floor(partner[k] / area));

    wings.push({
      slots,
      slice: `${h - a + 1}R`,
      read: (state) => slots.map((i, k) => homes.indexOf(state[i] * 6 + state[partner[k]])),
    });
  });

  const models = { wings, centers };
  cache.set(size, models);
  return models;
}

/** Khối 3x3 tạo từ góc, cạnh giữa và tâm của khối lẻ. */
export function outerThree(state: number[]): number[] {
  const size = Math.sqrt(state.length / 6);
  const pick = [0, (size - 1) / 2, size - 1];

  return CubeNxN.solvedState(3).map((_, i) => {
    const face = Math.floor(i / 9);
    return state[face * size * size + pick[Math.floor((i % 9) / 3)] * size + pick[i % 3]];
  });
}
