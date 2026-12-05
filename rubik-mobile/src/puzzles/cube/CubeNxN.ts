import { Puzzle } from "../../core/Puzzle";

/**
 * Khối lập phương NxN tổng quát.
 *
 * Trạng thái: 6 mặt theo thứ tự U R F D L B, mỗi mặt N*N ô (theo hàng).
 * Nước đi: "R", "R'", "R2" (lớp ngoài), "2R" (lớp thứ hai tính từ mặt R).
 * Hoán vị được sinh từ hình học nên không cần viết tay cho từng kích thước.
 */

export const FACES = "URFDLB";

export type Axis = 0 | 1 | 2; // x, y, z
export type Vec3 = [number, number, number];

/** Trục và phía của từng mặt. */
export const FACE_AXES: ReadonlyArray<{ axis: Axis; sign: 1 | -1 }> = [
  { axis: 1, sign: 1 },  // U
  { axis: 0, sign: 1 },  // R
  { axis: 2, sign: 1 },  // F
  { axis: 1, sign: -1 }, // D
  { axis: 0, sign: -1 }, // L
  { axis: 2, sign: -1 }, // B
];

export interface Sticker {
  face: number;
  /** Toạ độ khối con chứa ô, tâm khối lớn là gốc. */
  position: Vec3;
}

export interface LayerTurn {
  axis: Axis;
  /** Toạ độ của lớp trên trục xoay. */
  layer: number;
  /** Số góc 90° (âm hoặc dương) quanh chiều dương của trục. */
  quarterTurns: number;
}

/** Vị trí của mọi ô màu, đúng thứ tự trong mảng trạng thái. */
export function stickerLayout(size: number): Sticker[] {
  const h = (size - 1) / 2;
  const stickers: Sticker[] = [];

  for (let face = 0; face < 6; face++) {
    for (let row = 0; row < size; row++) {
      for (let col = 0; col < size; col++) {
        const a = col - h; // tăng dần theo cột
        const b = row - h; // tăng dần theo hàng
        const positions: Vec3[] = [
          [a, h, b],   // U
          [h, -b, -a], // R
          [a, -b, h],  // F
          [a, -h, -b], // D
          [-h, -b, a], // L
          [-a, -b, -h], // B
        ];
        stickers.push({ face, position: positions[face] });
      }
    }
  }

  return stickers;
}

/** Xoay một vector 90° ngược chiều kim đồng hồ quanh chiều dương của trục. */
function rotateOnce([x, y, z]: Vec3, axis: Axis): Vec3 {
  if (axis === 0) return [x, -z, y];
  if (axis === 1) return [z, y, -x];
  return [-y, x, z];
}

export function parseMove(move: string, size: number): LayerTurn {
  const match = /^(\d*)([URFDLB])(['2]?)$/.exec(move.trim());
  const depth = match && match[1] ? Number(match[1]) : 1;

  if (!match || depth < 1 || depth > Math.floor(size / 2)) {
    throw new Error(`Nước đi không hợp lệ: ${move}`);
  }

  const { axis, sign } = FACE_AXES[FACES.indexOf(match[2])];
  const amount = match[3] === "2" ? 2 : match[3] === "'" ? -1 : 1;

  return {
    axis,
    layer: sign * ((size - 1) / 2 - (depth - 1)),
    // Cùng chiều kim đồng hồ khi nhìn từ mặt đó.
    quarterTurns: -sign * amount,
  };
}

function buildPermutation(size: number, move: string): number[] {
  const stickers = stickerLayout(size);
  const { axis, layer, quarterTurns } = parseMove(move, size);
  const turns = ((quarterTurns % 4) + 4) % 4;

  const key = (p: Vec3, n: Vec3) =>
    `${p.map((v) => v * 2).join(",")}|${n.join(",")}`.replace(/-0\b/g, "0");

  const normalOf = (face: number): Vec3 => {
    const n: Vec3 = [0, 0, 0];
    n[FACE_AXES[face].axis] = FACE_AXES[face].sign;
    return n;
  };

  const indexByKey = new Map(
    stickers.map((s, i) => [key(s.position, normalOf(s.face)), i])
  );

  const permutation = stickers.map((_, i) => i);

  stickers.forEach((sticker, source) => {
    if (sticker.position[axis] !== layer) return;

    let p = sticker.position;
    let n = normalOf(sticker.face);

    for (let i = 0; i < turns; i++) {
      p = rotateOnce(p, axis);
      n = rotateOnce(n, axis);
    }

    permutation[indexByKey.get(key(p, n))!] = source;
  });

  return permutation;
}

export class CubeNxN extends Puzzle {
  public readonly name: string;

  constructor(public readonly size: number) {
    if (!Number.isInteger(size) || size < 2 || size > 7) {
      throw new Error("Kích thước khối phải từ 2 đến 7.");
    }

    super(CubeNxN.solvedState(size));
    this.name = `Cube ${size}x${size}`;

    for (const base of this.baseMoves()) {
      this.permutations[base] = buildPermutation(size, base);
    }
  }

  public static solvedState(size: number): number[] {
    return Array.from({ length: 6 * size * size }, (_, i) =>
      Math.floor(i / (size * size))
    );
  }

  private baseMoves(): string[] {
    const moves: string[] = [];

    for (let depth = 1; depth <= Math.floor(this.size / 2); depth++) {
      for (const face of FACES) {
        moves.push(depth === 1 ? face : `${depth}${face}`);
      }
    }

    return moves;
  }

  public getAvailableMoves(): string[] {
    return this.baseMoves().flatMap((m) => [m, `${m}'`, `${m}2`]);
  }

  public reset(): void {
    this.state = CubeNxN.solvedState(this.size);
  }

  public isSolved(): boolean {
    const area = this.size * this.size;

    return this.state.every(
      (color, i) => color === this.state[i - (i % area)]
    );
  }
}
