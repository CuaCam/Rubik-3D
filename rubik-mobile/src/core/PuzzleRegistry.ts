import { Puzzle } from "./Puzzle";
import { Cube3x3 } from "../puzzles/cube3x3/Cube3x3";

export interface PuzzleDefinition {
  id: string;
  name: string;
  description: string;
  create: () => Puzzle;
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

// Đăng ký các loại puzzle mặc định.
PuzzleRegistry.register({
  id: "cube-3x3",
  name: "Rubik 3x3",
  description: "Khối Rubik 3x3 tiêu chuẩn",
  create: () => new Cube3x3(),
});
