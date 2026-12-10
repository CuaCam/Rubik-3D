import { Puzzle } from "../../core/Puzzle";

/**
 * Khối lập phương NxN tổng quát.
 *
 * Trạng thái: 6 mặt theo thứ tự U R F D L B, mỗi mặt N*N ô (theo hàng).
 * Nước đi: "R", "R'", "R2" (lớp ngoài), "2R" (lớp thứ hai tính từ mặt R),
 * "M", "E", "S" (lớp giữa của khối lẻ, cùng chiều với L, D, F).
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
export function rotateOnce([x, y, z]: Vec3, axis: Axis): Vec3 {
  if (axis === 0) return [x, -z, y];
  if (axis === 1) return [z, y, -x];
  return [-y, x, z];
}

/** Lớp giữa và mặt quy định chiều xoay của nó. */
const MIDDLE: Record<string, string> = { M: "L", E: "D", S: "F" };

export function parseMove(move: string, size: number): LayerTurn {
  const middle = /^([MES])(['2]?)$/.exec(move.trim());

  if (middle && size % 2 === 1) {
    const outer = parseMove(MIDDLE[middle[1]] + middle[2], size);
    return { ...outer, layer: 0 };
  }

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

/** Tên nước đi xoay một lớp 90°; direction là dấu quay quanh trục dương. */
export function moveName(size: number, axis: Axis, layer: number, direction: number): string {
  if (layer === 0) {
    const name = "MES"[axis];
    const positive = parseMove(name, size).quarterTurns > 0;
    return positive === direction > 0 ? name : `${name}'`;
  }

  const sign = Math.sign(layer);
  const face = FACE_AXES.findIndex((f) => f.axis === axis && f.sign === sign);
  const depth = (size - 1) / 2 - Math.abs(layer) + 1;
  const clockwise = direction * sign < 0;

  return `${depth > 1 ? depth : ""}${FACES[face]}${clockwise ? "" : "'"}`;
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

export type CubeKind = "cube" | "mirror" | "floppy" | "void" | "tower" | "poly";

export class CubeNxN extends Puzzle {
  public readonly name: string;
  /** Biến thể quyết định cách hiển thị, nhập liệu và bộ giải. */
  public readonly kind: CubeKind = "cube";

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

  /** Kích thước ba chiều (x, y, z). */
  public get dims(): Vec3 {
    return [this.size, this.size, this.size];
  }

  /** Ô tâm cố định màu mặt (khối lẻ). */
  public get centersFixed(): boolean {
    return this.size % 2 === 1;
  }

  /** Khối rỗng ruột: mảnh tâm không hiển thị. */
  public get hollow(): boolean {
    return false;
  }

  /** Số cột của một mặt khi vẽ lưới nhập màu. */
  public faceColumns(_face: number): number {
    return this.size;
  }

  /** Toạ độ các khối con nằm trên bề mặt. */
  public cubiePositions(): Vec3[] {
    const axes = this.dims.map((n) => Array.from({ length: n }, (_, i) => i - (n - 1) / 2));
    const positions: Vec3[] = [];

    for (const x of axes[0]) {
      for (const y of axes[1]) {
        for (const z of axes[2]) {
          const inside = Math.abs(x) < axes[0][axes[0].length - 1]
            && Math.abs(y) < axes[1][axes[1].length - 1]
            && Math.abs(z) < axes[2][axes[2].length - 1];
          if (!inside) positions.push([x, y, z]);
        }
      }
    }

    return positions;
  }

  /** Lớp, góc xoay của một nước đi. */
  public turnOf(move: string): LayerTurn {
    return parseMove(move, this.size);
  }

  /** Tên nước đi khi vuốt lớp ở toạ độ `layer`; null nếu khối không cho xoay. */
  public nameFor(axis: Axis, layer: number, direction: number): string | null {
    return moveName(this.size, axis, layer, direction);
  }

  /** Vị trí các ô, đúng thứ tự trong mảng trạng thái. */
  public layout(): Sticker[] {
    return stickerLayout(this.size);
  }

  private baseMoves(): string[] {
    const moves: string[] = [];

    for (let depth = 1; depth <= Math.floor(this.size / 2); depth++) {
      for (const face of FACES) {
        moves.push(depth === 1 ? face : `${depth}${face}`);
      }
    }

    if (this.size % 2 === 1) moves.push(...Object.keys(MIDDLE));

    return moves;
  }

  /** Xáo trộn theo chuẩn: không dùng lớp giữa. */
  protected override getScrambleMoves(): string[] {
    return this.getAvailableMoves().filter((m) => !/^[MES]/.test(m));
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
