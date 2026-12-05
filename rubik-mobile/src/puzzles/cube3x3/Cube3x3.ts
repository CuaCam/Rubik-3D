import { Puzzle } from "../../core/Puzzle";

export class Cube3x3 extends Puzzle {
  public readonly name = "Cube 3x3";

  constructor() {
    super(Cube3x3.createSolvedState());

    this.permutations = {
      U: this.buildU(),
      R: this.buildR(),
      F: this.buildF(),
      D: this.buildD(),
      L: this.buildL(),
      B: this.buildB(),
    };
  }

  public static createSolvedState(): number[] {
    const arr: number[] = [];

    for (let face = 0; face < 6; face++) {
      for (let i = 0; i < 9; i++) {
        arr.push(face);
      }
    }

    return arr;
  }

  public reset(): void {
    this.state = Cube3x3.createSolvedState();
  }

  public isSolved(): boolean {
    for (let face = 0; face < 6; face++) {
      const centerColor = this.state[face * 9 + 4];

      for (let i = 0; i < 9; i++) {
        if (this.state[face * 9 + i] !== centerColor) {
          return false;
        }
      }
    }

    return true;
  }

  public getAvailableMoves(): string[] {
    return [
      "U", "U'", "U2",
      "R", "R'", "R2",
      "F", "F'", "F2",
      "D", "D'", "D2",
      "L", "L'", "L2",
      "B", "B'", "B2",
    ];
  }

  /**
   * Kiểm tra dữ liệu nhập:
   * - Phải có đúng 54 ô.
   * - Mỗi màu phải xuất hiện đúng 9 lần.
   * - Màu trung tâm phải đúng theo quy ước U R F D L B.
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
        return `Màu ${"URFDLB"[i]} đang có ${counts[i]} ô, cần đúng 9 ô.`;
      }
    }

    for (let face = 0; face < 6; face++) {
      if (state[face * 9 + 4] !== face) {
        return `Màu trung tâm mặt ${"URFDLB"[face]} không đúng.`;
      }
    }

    return null;
  }

  /**
   * Chuyển trạng thái 54 ô thành chuỗi URFDLB.
   */
  public static stateToFacelets(state: number[]): string {
    const error = Cube3x3.validateState(state);

    if (error) {
      throw new Error(error);
    }

    const letters = "URFDLB";

    return state.map((color) => letters[color]).join("");
  }

  private buildU(): number[] {
    const p = Array.from({ length: 54 }, (_, i) => i);

    const faceMap: Record<number, number> = {
      0: 6, 1: 3, 2: 0,
      3: 7,       5: 1,
      6: 8, 7: 5, 8: 2,
    };

    for (const [dst, src] of Object.entries(faceMap)) {
      p[Number(dst)] = src;
    }

    p[18] = 9;  p[19] = 10; p[20] = 11;
    p[9]  = 45; p[10] = 46; p[11] = 47;
    p[45] = 36; p[46] = 37; p[47] = 38;
    p[36] = 18; p[37] = 19; p[38] = 20;

    return p;
  }

  private buildR(): number[] {
    const p = Array.from({ length: 54 }, (_, i) => i);

    const faceMap: Record<number, number> = {
      9: 15, 10: 12, 11: 9,
      12: 16,        14: 10,
      15: 17, 16: 14, 17: 11,
    };

    for (const [dst, src] of Object.entries(faceMap)) {
      p[Number(dst)] = src;
    }

    p[2]  = 20; p[5]  = 23; p[8]  = 26;
    p[20] = 29; p[23] = 32; p[26] = 35;
    p[29] = 51; p[32] = 48; p[35] = 45;
    p[51] = 2;  p[48] = 5;  p[45] = 8;

    return p;
  }

  private buildF(): number[] {
    const p = Array.from({ length: 54 }, (_, i) => i);

    const faceMap: Record<number, number> = {
      18: 24, 19: 21, 20: 18,
      21: 25,         23: 19,
      24: 26, 25: 23, 26: 20,
    };

    for (const [dst, src] of Object.entries(faceMap)) {
      p[Number(dst)] = src;
    }

    p[6]  = 44; p[7]  = 41; p[8]  = 38;
    p[38] = 27; p[41] = 28; p[44] = 29;
    p[27] = 15; p[28] = 12; p[29] = 9;
    p[9]  = 6;  p[12] = 7;  p[15] = 8;

    return p;
  }

  private buildD(): number[] {
    const p = Array.from({ length: 54 }, (_, i) => i);

    const faceMap: Record<number, number> = {
      27: 33, 28: 30, 29: 27,
      30: 34,        32: 28,
      33: 35, 34: 32, 35: 29,
    };

    for (const [dst, src] of Object.entries(faceMap)) {
      p[Number(dst)] = src;
    }

    p[24] = 42; p[25] = 43; p[26] = 44;
    p[42] = 51; p[43] = 52; p[44] = 53;
    p[51] = 15; p[52] = 16; p[53] = 17;
    p[15] = 24; p[16] = 25; p[17] = 26;

    return p;
  }

  private buildL(): number[] {
    const p = Array.from({ length: 54 }, (_, i) => i);

    const faceMap: Record<number, number> = {
      36: 42, 37: 39, 38: 36,
      39: 43,        41: 37,
      42: 44, 43: 41, 44: 38,
    };

    for (const [dst, src] of Object.entries(faceMap)) {
      p[Number(dst)] = src;
    }

    p[0]  = 53; p[3]  = 50; p[6]  = 47;
    p[53] = 27; p[50] = 30; p[47] = 33;
    p[27] = 18; p[30] = 21; p[33] = 24;
    p[18] = 0;  p[21] = 3;  p[24] = 6;

    return p;
  }

  private buildB(): number[] {
    const p = Array.from({ length: 54 }, (_, i) => i);

    const faceMap: Record<number, number> = {
      45: 51, 46: 48, 47: 45,
      48: 52,        50: 46,
      51: 53, 52: 50, 53: 47,
    };

    for (const [dst, src] of Object.entries(faceMap)) {
      p[Number(dst)] = src;
    }

    p[0]  = 11; p[1]  = 14; p[2]  = 17;
    p[11] = 35; p[14] = 34; p[17] = 33;
    p[35] = 42; p[34] = 39; p[33] = 36;
    p[42] = 0;  p[39] = 1;  p[36] = 2;

    return p;
  }
}
