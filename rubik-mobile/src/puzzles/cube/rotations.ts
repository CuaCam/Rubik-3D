/** 24 cách xoay cả khối, và cách đổi nước đi giữa các hướng cầm. */
import {
  moveName, parseMove, stickerLayout, FACE_AXES,
  type Axis, type Vec3,
} from "./CubeNxN";

/** Ma trận xoay, mỗi hàng là một vector đơn vị. */
export type Rotation = [Vec3, Vec3, Vec3];

const apply = (m: Rotation, v: Vec3): Vec3 =>
  m.map((row) => row[0] * v[0] + row[1] * v[1] + row[2] * v[2] + 0) as Vec3;

function allRotations(): Rotation[] {
  const units: Vec3[] = [[1,0,0], [-1,0,0], [0,1,0], [0,-1,0], [0,0,1], [0,0,-1]];
  const result: Rotation[] = [];

  for (const x of units) {
    for (const y of units) {
      if (x.some((v, i) => v !== 0 && y[i] !== 0)) continue;
      const z: Vec3 = [
        x[1] * y[2] - x[2] * y[1] + 0,
        x[2] * y[0] - x[0] * y[2] + 0,
        x[0] * y[1] - x[1] * y[0] + 0,
      ];
      result.push([x, y, z]);
    }
  }

  return result;
}

export const ROTATIONS = allRotations();

/** Trạng thái sau khi xoay cả khối. */
export function rotateState(state: number[], size: number, rotation: Rotation): number[] {
  const layout = stickerLayout(size);
  const key = (p: Vec3, n: Vec3) => `${p.join(",")}|${n.join(",")}`;
  const normal = (face: number) => {
    const n: Vec3 = [0, 0, 0];
    n[FACE_AXES[face].axis] = FACE_AXES[face].sign;
    return n;
  };
  const index = new Map(layout.map((s, i) => [key(s.position.map((v) => v + 0) as Vec3, normal(s.face)), i]));
  const result = new Array<number>(state.length);

  layout.forEach((s, i) => {
    result[index.get(key(apply(rotation, s.position), apply(rotation, normal(s.face))))!] = state[i];
  });

  return result;
}

/** Nước đi tìm được trên khối đã xoay, đổi về nước đi trên khối gốc. */
export function unrotateMove(move: string, size: number, rotation: Rotation): string {
  const { axis, layer, quarterTurns } = parseMove(move, size);
  const unit: Vec3 = [0, 0, 0];
  unit[axis] = 1;
  const inverse = [0, 1, 2].map((c) => rotation.map((row) => row[c])) as Rotation;
  const turned = apply(inverse, unit);
  const newAxis = turned.findIndex((v) => v !== 0) as Axis;
  const sign = turned[newAxis];
  const name = moveName(size, newAxis, layer * sign, quarterTurns * sign);

  return Math.abs(quarterTurns) === 2 ? `${name.replace("'", "")}2` : name;
}
