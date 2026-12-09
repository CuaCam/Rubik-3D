/**
 * Floppy cube 1x3x3: một tầng, chỉ xoay nửa vòng R2 L2 F2 B2 (192 trạng thái).
 */
import {
  CubeNxN, FACE_AXES, parseMove, stickerLayout,
  type Axis, type CubeKind, type Sticker, type Vec3,
} from "../cube/CubeNxN";

const MOVES = ["R2", "L2", "F2", "B2"];

/** U, D đủ 9 ô; bốn mặt bên mỗi mặt 3 ô. */
const LAYOUT: Sticker[] = stickerLayout(3)
  .filter(({ face, position }) => face === 0 || face === 3 || position[1] === 0)
  .map(({ face, position: [x, , z] }) => ({ face, position: [x, 0, z] as Vec3 }));

const SOLVED = LAYOUT.map((s) => s.face);

function permutationOf(move: string): number[] {
  const { axis, layer } = parseMove(move, 3);
  const normal = (face: number) => {
    const n: Vec3 = [0, 0, 0];
    n[FACE_AXES[face].axis] = FACE_AXES[face].sign;
    return n;
  };
  const turn = (v: Vec3) => v.map((x, i) => (i === axis ? x : -x) + 0) as Vec3;
  const key = (p: Vec3, n: Vec3) => `${p.join(",")}|${n.join(",")}`;
  const index = new Map(LAYOUT.map((s, i) => [key(s.position, normal(s.face)), i]));
  const result = LAYOUT.map((_, i) => i);

  LAYOUT.forEach((s, i) => {
    if (s.position[axis] !== layer) return;
    result[index.get(key(turn(s.position), turn(normal(s.face))))!] = i;
  });

  return result;
}

const PERMUTATIONS = new Map(MOVES.map((m) => [m, permutationOf(m)]));
const step = (state: number[], move: string) => PERMUTATIONS.get(move)!.map((i) => state[i]);

export class Floppy extends CubeNxN {
  public override readonly kind: CubeKind = "floppy";

  constructor() {
    super(3);
    this.state = [...SOLVED];
  }

  public override get dims(): Vec3 {
    return [3, 1, 3];
  }

  /** Chỉ xoay nửa vòng bốn mặt bên. */
  public override nameFor(axis: Axis, layer: number, direction: number): string | null {
    const move = super.nameFor(axis, layer, direction);
    return move && /^[RLFB]/.test(move) ? `${move[0]}2` : null;
  }

  public override layout(): Sticker[] {
    return LAYOUT;
  }

  public override applyMove(move: string): void {
    if (!PERMUTATIONS.has(move)) throw new Error(`Invalid move: ${move}`);
    this.state = step(this.state, move);
  }

  public override getAvailableMoves(): string[] {
    return [...MOVES];
  }

  protected override getScrambleMoves(): string[] {
    return [...MOVES];
  }

  public override reset(): void {
    this.state = [...SOLVED];
  }

  public override isSolved(): boolean {
    return this.state.every((color, i) => color === SOLVED[i]);
  }
}

/** Lời giải ngắn nhất cho mọi trạng thái, tạo bằng BFS từ khối đã giải. */
let table: Map<string, string[]> | null = null;

function solutions(): Map<string, string[]> {
  if (table) return table;
  table = new Map([[SOLVED.join(), []]]);
  const queue = [SOLVED];

  for (const state of queue) {
    for (const move of MOVES) {
      const next = step(state, move);
      if (table.has(next.join())) continue;
      table.set(next.join(), [move, ...table.get(state.join())!]);
      queue.push(next);
    }
  }

  return table;
}

export function validateFloppy(state: number[]): string | null {
  return solutions().has(state.join())
    ? null
    : "Trạng thái này không thể có trên Floppy cube.";
}

export function solveFloppy(state: number[]): string[] {
  const solution = solutions().get(state.join());
  if (!solution) throw new Error(validateFloppy(state)!);
  return [...solution];
}
