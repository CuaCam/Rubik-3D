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

/**
 * Tứ diện chia `layers` lớp: 3 lớp là Pyraminx, 4 lớp là Master Pyraminx.
 * Với mỗi đỉnh có (layers - 1) nước: chữ thường xoay đỉnh, chữ hoa xoay hai lớp,
 * "3U" xoay ba lớp.
 */
export function pyraminxSpec(layers = 3): PolySpec {
  const n = layers;
  const V = vertices();
  const stickers: PolySticker[] = [];

  // Mặt f đối diện đỉnh f, màu f.
  for (let f = 0; f < 4; f++) {
    const [A, B, C] = [0, 1, 2, 3].filter((i) => i !== f).map((i) => V[i]);
    const normal = unit(scale(V[f], -1));
    const P = (i: number, j: number): Vec3 =>
      add(add(A, scale(sub(B, A), i / n)), scale(sub(C, A), j / n));
    const triangles: Vec3[][] = [];

    for (let i = 0; i < n; i++) {
      for (let j = 0; i + j < n; j++) {
        triangles.push([P(i, j), P(i + 1, j), P(i, j + 1)]);
        if (i + j < n - 1) triangles.push([P(i + 1, j), P(i, j + 1), P(i + 1, j + 1)]);
      }
    }

    for (const polygon of triangles) {
      stickers.push({ color: f, center: centroid(polygon), normal, polygon });
    }
  }

  const moves: PolyMove[] = [];
  V.forEach((vertex, v) => {
    const axis = unit(vertex);
    const angle = (-2 * Math.PI) / 3; // chiều kim đồng hồ nhìn từ đỉnh

    // Các mặt phẳng cắt chia chiều cao (từ đỉnh tới mặt đáy) thành n lớp bằng nhau.
    for (let k = 1; k < n; k++) {
      const plane = RADIUS - (k * 4 * RADIUS) / (3 * n);
      const name = k === 1 ? NAMES[v].toLowerCase() : k === 2 ? NAMES[v] : `${k}${NAMES[v]}`;
      moves.push({
        name,
        axis,
        angle,
        select: stickers.flatMap((s, i) => (dot(s.center, axis) > plane ? [i] : [])),
        big: k >= 2,
      });
    }
  });

  return { id: n === 3 ? "pyraminx" : "master", stickers, moves, body: V, inset: RADIUS / 3 };
}
