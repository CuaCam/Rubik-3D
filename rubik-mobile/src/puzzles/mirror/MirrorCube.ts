/**
 * Mirror cube: cơ chế giống 3x3, các mảnh một màu và khác kích thước.
 * Logic dùng lại 3x3; ở đây tính mảnh nào đang nằm ở đâu, xoay ra sao.
 */
import { CubeNxN, FACE_AXES, stickerLayout, type CubeKind, type Vec3 } from "../cube/CubeNxN";
import { ROTATIONS, type Rotation } from "../cube/rotations";

export class MirrorCube extends CubeNxN {
  public override readonly kind: CubeKind = "mirror";

  constructor() {
    super(3);
  }
}

/** Độ dày lớp phía âm và phía dương trên ba trục (lớp giữa dày 1). */
const THICKNESS: ReadonlyArray<[number, number]> = [[0.6, 1.4], [0.45, 1.55], [0.8, 1.2]];

/** Kích thước và tâm của mảnh có vị trí gốc `home`. */
export function pieceBox(home: Vec3): { size: Vec3; center: Vec3 } {
  const size = home.map((c, a) => (c === 0 ? 1 : THICKNESS[a][c < 0 ? 0 : 1])) as Vec3;
  const center = home.map((c, a) => (c * (1 + size[a])) / 2 + 0) as Vec3;
  return { size, center };
}

export interface PiecePose {
  slot: Vec3;
  home: Vec3;
  rotation: Rotation;
}

const normalOf = (face: number) => {
  const n: Vec3 = [0, 0, 0];
  n[FACE_AXES[face].axis] = FACE_AXES[face].sign;
  return n;
};

export function piecePoses(state: number[]): PiecePose[] {
  const slots = new Map<string, { slot: Vec3; stickers: Array<[Vec3, Vec3]> }>();

  stickerLayout(3).forEach(({ face, position }, i) => {
    const key = position.join();
    const entry = slots.get(key) ?? { slot: position, stickers: [] };
    // [hướng gốc của ô, hướng hiện tại]
    entry.stickers.push([normalOf(state[i]), normalOf(face)]);
    slots.set(key, entry);
  });

  return [...slots.values()].map(({ slot, stickers }) => {
    const home = [0, 1, 2].map((a) => stickers.reduce((sum, [from]) => sum + from[a], 0)) as Vec3;
    const rotation = ROTATIONS.find((r) =>
      stickers.every(([from, to]) =>
        r.every((row, a) => row[0] * from[0] + row[1] * from[1] + row[2] * from[2] === to[a])
      )
    )!;
    return { slot, home, rotation };
  });
}
