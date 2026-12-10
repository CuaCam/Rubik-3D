import { add, centroid, dot, scale, sub, unit, type PolyMove, type PolySpec, type PolySticker } from "./PolyPuzzle";
import type { Vec3 } from "../cube/CubeNxN";

/** Tên đỉnh: U (trên), R, L, B. Chữ in hoa xoay hai lớp, chữ thường chỉ xoay đỉnh. */
const NAMES = ["U", "R", "L", "B"];
const RADIUS = 2;

/** Tứ diện đều: một đỉnh hướng lên, ba đỉnh còn lại ở dưới. */
function vertices(): Vec3[] {
  const r = (RADIUS * 2 * Math.SQRT2) / 3;
  const low = (deg: number): Vec3 => [r * Math.sin((deg * Math.PI) / 180), -RADIUS / 3, r * Math.cos((deg * Math.PI) / 180)];
  return [[0, RADIUS, 0], low(60), low(-60), low(180)];
}

export function pyraminxSpec(): PolySpec {
  const V = vertices();
  const stickers: PolySticker[] = [];

  // Mặt f đối diện đỉnh f, màu f.
  for (let f = 0; f < 4; f++) {
    const [A, B, C] = [0, 1, 2, 3].filter((i) => i !== f).map((i) => V[i]);
    const normal = unit(scale(V[f], -1));
    const P = (i: number, j: number): Vec3 =>
      add(add(A, scale(sub(B, A), i / 3)), scale(sub(C, A), j / 3));
    const triangles: Vec3[][] = [];

    for (let i = 0; i < 3; i++) {
      for (let j = 0; i + j < 3; j++) {
        triangles.push([P(i, j), P(i + 1, j), P(i, j + 1)]);
        if (i + j < 2) triangles.push([P(i + 1, j), P(i, j + 1), P(i + 1, j + 1)]);
      }
    }

    for (const polygon of triangles) {
      stickers.push({ color: f, center: centroid(polygon), normal, polygon });
    }
  }

  const moves: PolyMove[] = [];
  V.forEach((vertex, k) => {
    const axis = unit(vertex);
    // Hai mặt phẳng cắt chia chiều cao thành ba lớp bằng nhau.
    const tipPlane = (5 * RADIUS) / 9;
    const middlePlane = RADIUS / 9;
    const above = (plane: number) =>
      stickers.flatMap((s, i) => (dot(s.center, axis) > plane ? [i] : []));
    const angle = (-2 * Math.PI) / 3; // chiều kim đồng hồ nhìn từ đỉnh

    moves.push({ name: NAMES[k].toLowerCase(), axis, angle, select: above(tipPlane), big: false });
    moves.push({ name: NAMES[k], axis, angle, select: above(middlePlane), big: true });
  });

  return { id: "pyraminx", stickers, moves, body: V, inset: RADIUS / 3 };
}
