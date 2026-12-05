/** Kiểm tra trạng thái nhập vào có lắp được trên khối thật hay không. */
import { FACES, stickerLayout } from "./CubeNxN";
import { permutationIsOdd, readCorners } from "./pieces";
import { ROTATIONS, rotateState, type Rotation } from "./rotations";
import { wingModel } from "./wings";

/** Hướng xoay đưa 6 ô tâm của khối 3x3 về đúng chỗ. */
export function centerRotation(state: number[]): Rotation | null {
  return ROTATIONS.find((r) => {
    const s = rotateState(state, 3, r);
    return [0, 1, 2, 3, 4, 5].every((f) => s[f * 9 + 4] === f);
  }) ?? null;
}

export function validateState(state: number[], size: number): string | null {
  const area = size * size;

  if (state.length !== 6 * area) return `Dữ liệu phải có chính xác ${6 * area} ô.`;
  if (state.some((c) => !Number.isInteger(c) || c < 0 || c > 5)) return "Có ô chứa màu không hợp lệ.";

  for (let color = 0; color < 6; color++) {
    const count = state.filter((c) => c === color).length;
    if (count !== area) return `Màu ${FACES[color]} đang có ${count} ô, cần đúng ${area} ô.`;
  }

  if (size === 3) return validate3(state);

  const corners = readCorners(state, size);
  if (typeof corners === "string") return corners;

  if (size === 4) {
    const wings = wingModel().read(state);
    if (new Set(wings).size !== 24 || wings.includes(-1)) {
      return "Các mảnh cạnh bị sai: có mảnh trùng nhau, lật ngược hoặc không tồn tại.";
    }

    const centers = [0, 0, 0, 0, 0, 0];
    stickerLayout(4).forEach(({ position }, i) => {
      if (position.filter((v) => Math.abs(v) < 1.5).length === 2) centers[state[i]]++;
    });
    const bad = centers.findIndex((n) => n !== 4);
    if (bad >= 0) return `Ô giữa màu ${FACES[bad]} đang có ${centers[bad]}, cần đúng 4.`;
  }

  return null;
}

function validate3(state: number[]): string | null {
  const rotation = centerRotation(state);
  if (!rotation) return "Các ô tâm không đúng vị trí so với nhau.";

  const s = rotateState(state, 3, rotation);
  const corners = readCorners(s, 3);
  if (typeof corners === "string") return corners;

  const slots = new Map<string, number[]>();
  stickerLayout(3).forEach(({ position }, i) => {
    if (position.filter((v) => v === 0).length !== 1) return;
    const key = position.join(",");
    slots.set(key, [...(slots.get(key) ?? []), i]);
  });

  // Ô chuẩn của cạnh: mặt U/D, nếu không có thì F/B.
  const rank = (i: number) => [0, 2, 1, 0, 2, 1][Math.floor(i / 9)];
  const edges = [...slots.values()].map((e) => e.sort((a, b) => rank(a) - rank(b)));
  const homes = edges.map((e) => e.map((i) => Math.floor(i / 9)).join());
  const order: number[] = [];
  let flips = 0;

  for (const [a, b] of edges) {
    let piece = homes.indexOf([s[a], s[b]].join());
    if (piece < 0) {
      piece = homes.indexOf([s[b], s[a]].join());
      flips++;
    }
    if (piece < 0) return "Có mảnh cạnh mang tổ hợp màu không tồn tại.";
    if (order.includes(piece)) return "Có hai mảnh cạnh giống nhau.";
    order.push(piece);
  }

  if (flips % 2) return "Có mảnh cạnh bị xoay sai, khối này không thể giải được.";

  return permutationIsOdd(order) === permutationIsOdd(corners.pieces)
    ? null
    : "Có hai mảnh bị đổi chỗ, khối này không thể giải được.";
}
