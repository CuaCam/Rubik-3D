import type { Vec3 } from "../cube/CubeNxN";
import { centroid, dot, unit, type PolyMove, type PolySpec, type PolySticker } from "./PolyPuzzle";

const H = 1.5;

/** Cùng quy ước mặt U R F D L B với khối lập phương; (a, b) là cột, hàng trên mặt. */
const FACE_POINT: Array<(a: number, b: number) => Vec3> = [
  (a, b) => [a, 1, b],
  (a, b) => [1, -b, -a],
  (a, b) => [a, -b, 1],
  (a, b) => [a, -1, -b],
  (a, b) => [-1, -b, a],
  (a, b) => [-a, -b, -1],
];
const FACE_NORMAL: Vec3[] = [[0, 1, 0], [1, 0, 0], [0, 0, 1], [0, -1, 0], [-1, 0, 0], [0, 0, -1]];

/** Hai đường chéo chia mỗi mặt thành bốn tam giác, mỗi tam giác thuộc một cạnh. */
const TRIANGLES: Array<Array<[number, number]>> = [
  [[-1, -1], [1, -1], [0, 0]],
  [[1, -1], [1, 1], [0, 0]],
  [[1, 1], [-1, 1], [0, 0]],
  [[-1, 1], [-1, -1], [0, 0]],
];

/** Bốn góc không kề nhau; mỗi nước xoay ba cạnh quanh góc đó. */
const AXES: Array<[string, Vec3]> = [
  ["R", [1, -1, -1]],
  ["L", [-1, -1, 1]],
  ["U", [-1, 1, -1]],
  ["F", [1, 1, 1]],
];

export function dinoSpec(): PolySpec {
  const stickers: PolySticker[] = [];

  for (let face = 0; face < 6; face++) {
    for (const shape of TRIANGLES) {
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
      // Chỉ sáu tam giác sát góc (ba cạnh); các tam giác còn lại có hình chiếu thấp hơn nhiều.
      select: stickers.flatMap((s, i) => (dot(s.center, axis) > 0.5 * H ? [i] : [])),
      big: false,
    };
  });

  const corners: Vec3[] = [];
  for (const x of [-H, H]) for (const y of [-H, H]) for (const z of [-H, H]) corners.push([x, y, z]);

  return { id: "dino", stickers, moves, body: corners, inset: H };
}
