/** Nhận diện các mảnh góc, cạnh của khối NxN từ mảng ô màu. */
import { stickerLayout, type Vec3 } from "./CubeNxN";

const faceOf = (index: number, size: number) => Math.floor(index / (size * size));

/** Các ô của 8 góc; ô U/D đứng đầu, hai ô còn lại theo cùng chiều quay. */
export function cornerSlots(size: number): number[][] {
  const groups = new Map<string, { position: Vec3; indices: number[] }>();

  stickerLayout(size).forEach(({ position }, index) => {
    const key = position.join(",");
    const group = groups.get(key) ?? { position, indices: [] };
    group.indices.push(index);
    groups.set(key, group);
  });

  const axisOf = (i: number) => [1, 0, 2, 1, 0, 2][faceOf(i, size)];

  return [...groups.values()]
    .filter((g) => g.indices.length === 3)
    .map(({ position: [x, y, z], indices }) => {
      const sorted = [...indices].sort((a, b) => Number(axisOf(a) !== 1) - Number(axisOf(b) !== 1));
      const wantSecond = x * y * z > 0 ? 0 : 2;
      if (axisOf(sorted[1]) !== wantSecond) [sorted[1], sorted[2]] = [sorted[2], sorted[1]];
      return sorted;
    });
}

export interface CornerState {
  /** pieces[slot] = mảnh đang nằm ở vị trí đó. */
  pieces: number[];
  /** twists[slot] = vị trí của ô chuẩn trong mảnh (0..2). */
  twists: number[];
}

export function readCorners(state: number[], size: number): CornerState | string {
  const slots = cornerSlots(size);
  const homes = slots.map((s) => s.map((i) => faceOf(i, size)));
  const pieces: number[] = [];
  const twists: number[] = [];

  for (const slot of slots) {
    const colors = slot.map((i) => state[i]);
    let found = -1;

    homes.forEach((home, piece) => {
      for (let r = 0; r < 3; r++) {
        if (home.every((c, k) => colors[(k + r) % 3] === c)) {
          found = piece;
          twists.push(r);
        }
      }
    });

    if (found < 0) return "Có mảnh góc mang tổ hợp màu không tồn tại.";
    if (pieces.includes(found)) return "Có hai mảnh góc giống nhau.";
    pieces.push(found);
  }

  if (twists.reduce((a, b) => a + b, 0) % 3 !== 0) {
    return "Có mảnh góc bị xoay sai, khối này không thể giải được.";
  }

  return { pieces, twists };
}

export function permutationIsOdd(p: number[]): boolean {
  let inversions = 0;
  for (let i = 0; i < p.length; i++) {
    for (let j = i + 1; j < p.length; j++) {
      if (p[i] > p[j]) inversions++;
    }
  }
  return inversions % 2 === 1;
}
