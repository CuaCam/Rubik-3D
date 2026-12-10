import type { Vec3 } from "../cube/CubeNxN";
import { centroid, dot, unit, type PolyMove, type PolySpec, type PolySticker } from "./PolyPuzzle";

const H = 1.5; // nửa cạnh, bằng khối 3x3

/** Cùng quy ước mặt U R F D L B như khối lập phương; (a, b) là cột, hàng trên mặt. */
const FACE_POINT: Array<(a: number, b: number) => Vec3> = [
  (a, b) => [a, 1, b],
  (a, b) => [1, -b, -a],
  (a, b) => [a, -b, 1],
  (a, b) => [a, -1, -b],
  (a, b) => [-1, -b, a],
  (a, b) => [-a, -b, -1],
];
const FACE_NORMAL: Vec3[] = [[0, 1, 0], [1, 0, 0], [0, 0, 1], [0, -1, 0], [-1, 0, 0], [0, 0, -1]];

/** Mỗi mặt: một ô tâm hình thoi và bốn ô tam giác ở góc. */
const SHAPES: Array<Array<[number, number]>> = [
  [[0, -1], [1, 0], [0, 1], [-1, 0]],
  [[-1, -1], [0, -1], [-1, 0]],
  [[1, -1], [0, -1], [1, 0]],
  [[-1, 1], [-1, 0], [0, 1]],
  [[1, 1], [1, 0], [0, 1]],
];

/** Góc cắt: bốn góc không kề nhau, gắn vào mặt trùng tên. */
const AXES: Array<[string, Vec3]> = [
  ["R", [1, -1, -1]],
  ["L", [-1, -1, 1]],
  ["U", [-1, 1, -1]],
  ["F", [1, 1, 1]],
];

export function skewbSpec(): PolySpec {
  const stickers: PolySticker[] = [];

  for (let face = 0; face < 6; face++) {
    for (const shape of SHAPES) {
      const polygon = shape.map(([a, b]) => FACE_POINT[face](a, b).map((v) => v * H) as Vec3);
      stickers.push({ color: face, center: centroid(polygon), normal: FACE_NORMAL[face], polygon });
    }
  }

  const moves: PolyMove[] = AXES.map(([name, corner]) => {
    const axis = unit(corner);
    return {
      name,
      axis,
      angle: (-2 * Math.PI) / 3,
      select: stickers.flatMap((s, i) => (dot(s.center, axis) > 0 ? [i] : [])),
      big: false,
    };
  });

  const corners: Vec3[] = [];
  for (const x of [-H, H]) for (const y of [-H, H]) for (const z of [-H, H]) corners.push([x, y, z]);

  return { id: "skewb", stickers, moves, body: corners, inset: H };
}
