import type { Vec3 } from "../cube/CubeNxN";
import {
  add, centroid, cross, dot, rotate, scale, sub, unit,
  type PolyMove, type PolySpec, type PolySticker,
} from "./PolyPuzzle";

const PHI = (1 + Math.sqrt(5)) / 2;
const SCALE = 1.35;

/** 20 đỉnh của thập nhị diện đều. */
function dodecahedron(): Vec3[] {
  const p: Vec3[] = [];
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) p.push([x, y, z]);
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    p.push([0, a / PHI, b * PHI], [a / PHI, b * PHI, 0], [b * PHI, 0, a / PHI]);
  }
  return p;
}

export function megaminxSpec(): PolySpec {
  // Hướng 12 mặt sau khi xoay, tính trực tiếp từ các đỉnh đã xoay.
  const raw = dodecahedron();
  const top = unit([0, PHI, 1]);
  const tiltAxis = unit(cross(top, [0, 1, 0]));
  const tiltAngle = Math.acos(dot(top, [0, 1, 0]));
  const dirs: Vec3[] = [];
  for (const s of [-1, 1]) for (const t of [-1, 1]) dirs.push([s, 0, t * PHI], [0, s * PHI, t], [s * PHI, t, 0]);
  const tiltedDirs = dirs.map((d) => rotate(unit(d), tiltAxis, tiltAngle));
  const upper = tiltedDirs.filter((d) => d[1] > 0.1 && d[1] < 0.9);
  const frontDir = upper.reduce((best, d) => (Math.abs(Math.atan2(d[0], d[2])) < Math.abs(Math.atan2(best[0], best[2])) ? d : best));
  const spin = -Math.atan2(frontDir[0], frontDir[2]);
  const place = (p: Vec3): Vec3 => rotate(rotate(p, tiltAxis, tiltAngle), [0, 1, 0], spin);
  const vertices = raw.map((v) => scale(place(v), SCALE));
  const normals = dirs.map((d) => unit(place(d)));

  // Thứ tự mặt: màu k đối diện màu k + 6.
  const azimuth = (n: Vec3) => ((Math.atan2(n[0], n[2]) * 180) / Math.PI + 360) % 360;
  const near = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180) < 1;
  const pick = (test: (n: Vec3) => boolean, az?: number) =>
    normals.find((n) => test(n) && (az === undefined || near(azimuth(n), az)))!;
  const names = ["U", "F", "R", "BR", "BL", "L", "D", "DB", "DBL", "DL", "DR", "DBR"];
  const faces: Vec3[] = [
    pick((n) => n[1] > 0.99),
    ...[0, 72, 144, 216, 288].map((az) => pick((n) => n[1] > 0.1 && n[1] < 0.9, az)),
    pick((n) => n[1] < -0.99),
    ...[180, 252, 324, 36, 108].map((az) => pick((n) => n[1] < -0.1 && n[1] > -0.9, az)),
  ];

  const stickers: PolySticker[] = [];
  faces.forEach((normal, color) => {
    const reach = Math.max(...vertices.map((v) => dot(v, normal)));
    const corners = vertices.filter((v) => dot(v, normal) > reach - 1e-6);
    const c = centroid(corners);
    // Sắp xếp các đỉnh quanh mặt theo góc.
    const e1 = unit(sub(corners[0], c));
    const e2 = cross(normal, e1);
    const P = [...corners].sort((a, b) =>
      Math.atan2(dot(sub(a, c), e2), dot(sub(a, c), e1)) - Math.atan2(dot(sub(b, c), e2), dot(sub(b, c), e1)));
    const Q = P.map((p) => add(c, scale(sub(p, c), 0.45)));
    const along = (i: number, t: number) => add(P[i], scale(sub(P[(i + 1) % 5], P[i]), t));
    const prev = (i: number) => (i + 4) % 5;
    const polygons: Vec3[][] = [
      Q,
      ...P.map((_, i) => [along(i, 0.3), along(i, 0.7), Q[(i + 1) % 5], Q[i]]),
      ...P.map((p, i) => [p, along(i, 0.3), Q[i], along(prev(i), 0.7)]),
    ];
    for (const polygon of polygons) stickers.push({ color, center: centroid(polygon), normal, polygon });
  });

  const moves: PolyMove[] = faces.map((axis, face) => {
    // Lớp xoay: mặt, 5 cạnh và 5 góc quanh nó (26 ô); mặt phẳng cắt nằm ở khe lớn nhất.
    const heights = stickers.map((s, i) => ({ i, h: dot(s.center, axis) })).sort((a, b) => b.h - a.h);
    const cut = (heights[25].h + heights[26].h) / 2;
    return {
      name: names[face],
      axis,
      angle: (-2 * Math.PI) / 5,
      select: heights.filter((x) => x.h > cut).map((x) => x.i).sort((a, b) => a - b),
      big: false,
    };
  });

  const reach = Math.max(...vertices.map((v) => dot(v, faces[0])));
  return { id: "megaminx", stickers, moves, body: vertices, inset: reach };
}
