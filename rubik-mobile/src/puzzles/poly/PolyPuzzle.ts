/**
 * Khối đa diện xoay quanh một trục xuyên tâm (Pyraminx, Skewb...).
 * Mỗi ô màu là một đa giác; nước đi là phép xoay một nhóm ô quanh một trục.
 * Hoán vị được sinh từ hình học nên mô hình logic không phụ thuộc phần vẽ.
 */
import { CubeNxN, type CubeKind, type Sticker, type Vec3 } from "../cube/CubeNxN";

export interface PolySticker {
  /** Màu (và mặt) ban đầu của ô. */
  color: number;
  center: Vec3;
  normal: Vec3;
  polygon: Vec3[];
}

export interface PolyMove {
  name: string;
  /** Trục đơn vị; góc dương xoay ngược chiều kim đồng hồ nhìn từ đầu trục. */
  axis: Vec3;
  angle: number;
  select: number[];
  /** Nước xoay nhiều lớp (Pyraminx: hai lớp trên). */
  big: boolean;
}

export interface PolySpec {
  id: "pyraminx" | "master" | "skewb" | "dino" | "megaminx";
  stickers: PolySticker[];
  moves: PolyMove[];
  /** Các đỉnh của thân khối (vỏ lồi). */
  body: Vec3[];
  /** Khoảng cách từ tâm tới mặt gần nhất, để chừa khe nhỏ cho ô màu. */
  inset: number;
}

export const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scale = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const unit = (a: Vec3): Vec3 => scale(a, 1 / Math.hypot(...a));
export const centroid = (points: Vec3[]): Vec3 => scale(points.reduce(add), 1 / points.length);

/** Công thức Rodrigues. */
export function rotate(v: Vec3, axis: Vec3, angle: number): Vec3 {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return add(add(scale(v, c), scale(cross(axis, v), s)), scale(axis, dot(axis, v) * (1 - c)));
}

const keyOf = (center: Vec3, normal: Vec3) =>
  [...center, ...normal].map((v) => Math.round(v * 1000) + 0).join(",");

function permutationOf(stickers: PolySticker[], move: PolyMove): number[] {
  const index = new Map(stickers.map((s, i) => [keyOf(s.center, s.normal), i]));
  const permutation = stickers.map((_, i) => i);

  for (const source of move.select) {
    const s = stickers[source];
    const target = index.get(keyOf(rotate(s.center, move.axis, move.angle), rotate(s.normal, move.axis, move.angle)));
    if (target === undefined) throw new Error(`Nước ${move.name} không khớp hình học.`);
    permutation[target] = source;
  }

  return permutation;
}

const invert = (p: number[]) => {
  const result = new Array<number>(p.length);
  p.forEach((source, dest) => (result[source] = dest));
  return result;
};

export class PolyPuzzle extends CubeNxN {
  public override readonly kind: CubeKind = "poly";
  private readonly table = new Map<string, number[]>();

  constructor(public readonly spec: PolySpec) {
    super(3);
    this.state = spec.stickers.map((s) => s.color);

    for (const move of spec.moves) {
      const forward = permutationOf(spec.stickers, move);
      this.table.set(move.name, forward);
      this.table.set(`${move.name}'`, invert(forward));
    }
  }

  public get variant(): PolySpec["id"] {
    return this.spec.id;
  }

  public override get centersFixed(): boolean {
    return false;
  }

  public override layout(): Sticker[] {
    return [];
  }

  public solvedColors(): number[] {
    return this.spec.stickers.map((s) => s.color);
  }

  /** Hoán vị của từng nước (cả chiều ngược), dùng cho bộ giải. */
  public movePermutations(): Array<{ name: string; permutation: number[] }> {
    return [...this.table].map(([name, permutation]) => ({ name, permutation }));
  }

  /** Nhóm ô bị xoay, trục và góc của một nước; "X'" là chiều ngược. */
  public polyTurn(move: string): { axis: Vec3; angle: number; indices: number[]; big: boolean } {
    const inverse = move.endsWith("'");
    const base = this.spec.moves.find((m) => m.name === (inverse ? move.slice(0, -1) : move));
    if (!base) throw new Error(`Invalid move: ${move}`);
    return { axis: base.axis, angle: inverse ? -base.angle : base.angle, indices: base.select, big: base.big };
  }

  public override applyMove(move: string): void {
    const permutation = this.table.get(move.trim());
    if (!permutation) throw new Error(`Invalid move: ${move}`);
    this.state = permutation.map((source) => this.state[source]);
  }

  public override getAvailableMoves(): string[] {
    return [...this.table.keys()];
  }

  public override reset(): void {
    this.state = this.solvedColors();
  }

  /** Mỗi mặt cùng một màu. */
  public override isSolved(): boolean {
    const first = new Map<number, number>();
    return this.spec.stickers.every((s, i) => {
      const expected = first.get(s.color) ?? first.set(s.color, this.state[i]).get(s.color);
      return this.state[i] === expected;
    });
  }
}

/** Số ô mỗi màu phải khớp với khối đã giải. */
export function validatePoly(puzzle: PolyPuzzle, state: number[]): string | null {
  const solved = puzzle.solvedColors();
  if (state.length !== solved.length) return `Dữ liệu phải có chính xác ${solved.length} ô.`;
  const colors = Math.max(...solved) + 1;
  if (state.some((c) => !Number.isInteger(c) || c < 0 || c >= colors)) return "Có ô chứa màu không hợp lệ.";

  for (let color = 0; color < colors; color++) {
    const have = state.filter((c) => c === color).length;
    const need = solved.filter((c) => c === color).length;
    if (have !== need) return `Màu ${color} đang có ${have} ô, cần đúng ${need} ô.`;
  }

  return null;
}
