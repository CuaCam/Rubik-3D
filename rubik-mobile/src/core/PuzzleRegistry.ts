import { Puzzle } from "./Puzzle";
import { CubeNxN } from "../puzzles/cube/CubeNxN";
import { Cube3x3 } from "../puzzles/cube3x3/Cube3x3";

export interface PuzzleDefinition {
  id: string;
  name: string;
  description: string;
  /** Số nước khi xáo trộn. */
  scrambleLength: number;
  /** Hỗ trợ gợi ý lời giải và nhập màu thủ công. */
  hasSolver: boolean;
  create: () => CubeNxN;
}

export class PuzzleRegistry {
  private static puzzles = new Map<string, PuzzleDefinition>();

  public static register(definition: PuzzleDefinition): void {
    if (this.puzzles.has(definition.id)) {
      throw new Error(`Puzzle already registered: ${definition.id}`);
    }

    this.puzzles.set(definition.id, definition);
  }

  public static get(id: string): PuzzleDefinition {
    const puzzle = this.puzzles.get(id);

    if (!puzzle) {
      throw new Error(`Unknown puzzle: ${id}`);
    }

    return puzzle;
  }

  public static getAll(): PuzzleDefinition[] {
    return Array.from(this.puzzles.values());
  }
}

export type { Puzzle };

// Đăng ký các loại puzzle mặc định.
// Thêm khối lập phương mới: chỉ cần thêm một dòng vào danh sách dưới đây.
for (const [size, scrambleLength] of [[2, 11], [3, 20], [4, 40]]) {
  PuzzleRegistry.register({
    id: `cube-${size}x${size}`,
    name: `${size}×${size}`,
    description: `Khối Rubik ${size}x${size}`,
    scrambleLength,
    hasSolver: size === 3,
    create: () => (size === 3 ? new Cube3x3() : new CubeNxN(size)),
  });
}
