import { CubeNxN, FACES, stickerLayout, type Vec3 } from "../cube/CubeNxN";

export class Cube3x3 extends CubeNxN {
  constructor() {
    super(3);
  }

  public static createSolvedState(): number[] {
    return CubeNxN.solvedState(3);
  }

  /**
   * Kiểm tra dữ liệu nhập:
   * - Phải có đúng 54 ô.
   * - Mỗi màu phải xuất hiện đúng 9 lần.
   * - Màu trung tâm phải đúng theo quy ước U R F D L B.
   * - Trạng thái phải lắp được trên khối thật (giải được).
   */
  public static validateState(state: number[]): string | null {
    if (state.length !== 54) {
      return "Dữ liệu phải có chính xác 54 ô.";
    }

    const counts = [0, 0, 0, 0, 0, 0];

    for (const color of state) {
      if (!Number.isInteger(color) || color < 0 || color > 5) {
        return "Có ô chứa màu không hợp lệ.";
      }

      counts[color]++;
    }

    for (let i = 0; i < 6; i++) {
      if (counts[i] !== 9) {
        return `Màu ${FACES[i]} đang có ${counts[i]} ô, cần đúng 9 ô.`;
      }
    }

    for (let face = 0; face < 6; face++) {
      if (state[face * 9 + 4] !== face) {
        return `Màu trung tâm mặt ${FACES[face]} không đúng.`;
      }
    }

    return checkSolvable(state);
  }

  /** Chuyển trạng thái 54 ô thành chuỗi URFDLB. */
  public static stateToFacelets(state: number[]): string {
    const error = Cube3x3.validateState(state);

    if (error) {
      throw new Error(error);
    }

    return state.map((color) => FACES[color]).join("");
  }
}

/** Gom các ô màu theo mảnh (cạnh có 2 ô, góc có 3 ô). */
function piecesWithStickers(count: 2 | 3): number[][] {
  const groups = new Map<string, { position: Vec3; indices: number[] }>();

  stickerLayout(3).forEach(({ position }, index) => {
    const key = position.join(",");
    const group = groups.get(key) ?? { position, indices: [] };
    group.indices.push(index);
    groups.set(key, group);
  });

  return [...groups.values()]
    .filter((g) => g.indices.length === count)
    .map(({ position: [x, y, z], indices }) => {
      // Ô chuẩn đứng đầu: mặt U/D, nếu không có thì F/B.
      const rank = (i: number) => [0, 2, 1, 0, 2, 1][Math.floor(i / 9)];
      const sorted = [...indices].sort((a, b) => rank(a) - rank(b));

      // Góc: sắp hai ô còn lại theo cùng một chiều quay.
      if (count === 3) {
        const axisOf = (i: number) => [1, 0, 2, 1, 0, 2][Math.floor(i / 9)];
        const wantSecond = x * y * z > 0 ? 0 : 2;
        if (axisOf(sorted[1]) !== wantSecond) {
          [sorted[1], sorted[2]] = [sorted[2], sorted[1]];
        }
      }

      return sorted;
    });
}

function permutationIsOdd(p: number[]): boolean {
  let inversions = 0;

  for (let i = 0; i < p.length; i++) {
    for (let j = i + 1; j < p.length; j++) {
      if (p[i] > p[j]) inversions++;
    }
  }

  return inversions % 2 === 1;
}

function checkSolvable(state: number[]): string | null {
  const parities: boolean[] = [];

  for (const [count, label] of [[3, "góc"], [2, "cạnh"]] as const) {
    const slots = piecesWithStickers(count);
    const homes = slots.map((s) => s.map((i) => Math.floor(i / 9)));
    const order: number[] = [];
    let twist = 0;

    for (const slot of slots) {
      const colors = slot.map((i) => state[i]);
      let found = -1;
      let turn = 0;

      homes.forEach((home, piece) => {
        for (let r = 0; r < count; r++) {
          if (home.every((c, k) => colors[(k + r) % count] === c)) {
            found = piece;
            turn = r;
          }
        }
      });

      if (found < 0) return `Có mảnh ${label} mang tổ hợp màu không tồn tại.`;
      if (order.includes(found)) return `Có hai mảnh ${label} giống nhau.`;

      order.push(found);
      twist += turn;
    }

    if (twist % count !== 0) {
      return `Có mảnh ${label} bị xoay sai, khối này không thể giải được.`;
    }

    parities.push(permutationIsOdd(order));
  }

  return parities[0] === parities[1]
    ? null
    : "Có hai mảnh bị đổi chỗ, khối này không thể giải được.";
}
