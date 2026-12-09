/**
 * Khối hộp (tower): 2x2x3 và 3x3x2.
 * Lớp có tiết diện vuông xoay được 90°; lớp hình chữ nhật chỉ xoay nửa vòng.
 * Tên nước: U R F D L B cho lớp ngoài, M E S cho lớp giữa (cùng chiều L, D, F).
 */
import {
  CubeNxN, FACES, FACE_AXES, rotateOnce,
  type Axis, type CubeKind, type LayerTurn, type Sticker, type Vec3,
} from "../cube/CubeNxN";

export type TowerShape = "2x2x3" | "3x3x2";

export const TOWER_DIMS: Record<TowerShape, Vec3> = {
  "2x2x3": [2, 3, 2],
  "3x3x2": [3, 2, 3],
};

/** Mặt: số cột/hàng theo trục và công thức toạ độ (a: cột, b: hàng). */
export function cuboidLayout(dims: Vec3): { stickers: Sticker[]; columns: number[] } {
  const [nx, ny, nz] = dims;
  const [hx, hy, hz] = dims.map((n) => (n - 1) / 2);
  const faces: Array<{ cols: number; rows: number; at: (a: number, b: number) => Vec3 }> = [
    { cols: nx, rows: nz, at: (a, b) => [a, hy, b] },    // U
    { cols: nz, rows: ny, at: (a, b) => [hx, -b, -a] },  // R
    { cols: nx, rows: ny, at: (a, b) => [a, -b, hz] },   // F
    { cols: nx, rows: nz, at: (a, b) => [a, -hy, -b] },  // D
    { cols: nz, rows: ny, at: (a, b) => [-hx, -b, a] },  // L
    { cols: nx, rows: ny, at: (a, b) => [-a, -b, -hz] }, // B
  ];
  const stickers: Sticker[] = [];

  faces.forEach(({ cols, rows, at }, face) => {
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const [x, y, z] = at(col - (cols - 1) / 2, row - (rows - 1) / 2);
        stickers.push({ face, position: [x + 0, y + 0, z + 0] });
      }
    }
  });

  return { stickers, columns: faces.map((f) => f.cols) };
}

const SLICE_SIGN = { M: -1, E: -1, S: 1 } as const;

/** Bảng nước đi: tên đầy đủ (kể cả ' và 2) → lớp và góc xoay. */
function turnTable(dims: Vec3): Map<string, LayerTurn> {
  const table = new Map<string, LayerTurn>();

  for (const axis of [0, 1, 2] as Axis[]) {
    const [p, q] = [0, 1, 2].filter((a) => a !== axis);
    const square = dims[p] === dims[q];
    const h = (dims[axis] - 1) / 2;

    for (let i = 0; i < dims[axis]; i++) {
      const layer = i - h;
      let letter: string;
      let sign: number;

      if (layer === 0) {
        letter = "MES"[axis];
        sign = SLICE_SIGN[letter as keyof typeof SLICE_SIGN];
      } else {
        sign = Math.sign(layer);
        letter = FACES[FACE_AXES.findIndex((f) => f.axis === axis && f.sign === sign)];
      }

      const variants: Array<[string, number]> = square
        ? [["", 1], ["'", -1], ["2", 2]]
        : [["2", 2]];
      for (const [suffix, amount] of variants) {
        table.set(letter + suffix, { axis, layer, quarterTurns: -sign * amount });
      }
    }
  }

  return table;
}

function buildPermutation(stickers: Sticker[], turn: LayerTurn): number[] {
  const key = (p: Vec3, n: Vec3) => `${p.map((v) => Math.round(v * 2) + 0)}|${n}`;
  const normal = (face: number): Vec3 => {
    const n: Vec3 = [0, 0, 0];
    n[FACE_AXES[face].axis] = FACE_AXES[face].sign;
    return n;
  };
  const index = new Map(stickers.map((s, i) => [key(s.position, normal(s.face)), i]));
  const permutation = stickers.map((_, i) => i);
  const turns = ((turn.quarterTurns % 4) + 4) % 4;

  stickers.forEach((sticker, source) => {
    if (sticker.position[turn.axis] !== turn.layer) return;
    let p = sticker.position;
    let n = normal(sticker.face);
    for (let i = 0; i < turns; i++) {
      p = rotateOnce(p, turn.axis);
      n = rotateOnce(n, turn.axis);
    }
    permutation[index.get(key(p, n))!] = source;
  });

  return permutation;
}

export class Tower extends CubeNxN {
  public override readonly kind: CubeKind = "tower";
  private readonly shape: Vec3;
  private readonly stickers: Sticker[];
  private readonly columns: number[];
  private readonly turns: Map<string, LayerTurn>;
  private readonly moves: Map<string, number[]>;

  constructor(shapeName: TowerShape) {
    super(3);
    this.shape = TOWER_DIMS[shapeName];
    ({ stickers: this.stickers, columns: this.columns } = cuboidLayout(this.shape));
    this.turns = turnTable(this.shape);
    this.moves = new Map(
      [...this.turns].map(([name, turn]) => [name, buildPermutation(this.stickers, turn)])
    );
    this.state = this.solved();
  }

  private solved(): number[] {
    return this.stickers.map((s) => s.face);
  }

  public override get dims(): Vec3 {
    return this.shape;
  }

  public override get centersFixed(): boolean {
    return false;
  }

  public override faceColumns(face: number): number {
    return this.columns[face];
  }

  public override layout(): Sticker[] {
    return this.stickers;
  }

  public override turnOf(move: string): LayerTurn {
    const turn = this.turns.get(move);
    if (!turn) throw new Error(`Invalid move: ${move}`);
    return turn;
  }

  public override nameFor(axis: Axis, layer: number, direction: number): string | null {
    const candidates = [...this.turns].filter(([, t]) => t.axis === axis && t.layer === layer);
    const quarter = candidates.find(([, t]) => Math.abs(t.quarterTurns) === 1 && Math.sign(t.quarterTurns) === Math.sign(direction));
    const half = candidates.find(([, t]) => Math.abs(t.quarterTurns) === 2);
    // Lớp hình chữ nhật chỉ có nửa vòng.
    return (candidates.some(([, t]) => Math.abs(t.quarterTurns) === 1) ? quarter : half)?.[0] ?? null;
  }

  public override applyMove(move: string): void {
    const permutation = this.moves.get(move.trim());
    if (!permutation) throw new Error(`Invalid move: ${move}`);
    this.state = permutation.map((source) => this.state[source]);
  }

  public override getAvailableMoves(): string[] {
    return [...this.moves.keys()];
  }

  public movePermutations(): Array<{ name: string; permutation: number[] }> {
    return [...this.moves].map(([name, permutation]) => ({ name, permutation }));
  }

  public solvedColors(): number[] {
    return this.solved();
  }

  public override reset(): void {
    this.state = this.solved();
  }

  /** Mỗi mặt cùng một màu (không cần đúng màu quy ước). */
  public override isSolved(): boolean {
    const first = new Map<number, number>();
    return this.stickers.every((s, i) => {
      const expected = first.get(s.face) ?? first.set(s.face, this.state[i]).get(s.face);
      return this.state[i] === expected;
    });
  }
}

export function validateTower(shape: TowerShape, state: number[]): string | null {
  const solved = new Tower(shape).solvedColors();
  if (state.length !== solved.length) return `Dữ liệu phải có chính xác ${solved.length} ô.`;
  if (state.some((c) => !Number.isInteger(c) || c < 0 || c > 5)) return "Có ô chứa màu không hợp lệ.";

  for (let color = 0; color < 6; color++) {
    const have = state.filter((c) => c === color).length;
    const need = solved.filter((c) => c === color).length;
    if (have !== need) return `Màu ${FACES[color]} đang có ${have} ô, cần đúng ${need} ô.`;
  }

  return null;
}

export function towerShapeOf(dims: Vec3): TowerShape {
  return dims.join("x") === "2x3x2" ? "2x2x3" : "3x3x2";
}
