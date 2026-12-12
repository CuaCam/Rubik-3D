import { CubeNxN } from "../puzzles/cube/CubeNxN";
import { Floppy } from "../puzzles/floppy/Floppy";
import { MirrorCube } from "../puzzles/mirror/MirrorCube";
import { PolyPuzzle } from "../puzzles/poly/PolyPuzzle";
import { dinoSpec } from "../puzzles/poly/dino";
import { megaminxSpec } from "../puzzles/poly/megaminx";
import { pyraminxSpec } from "../puzzles/poly/pyraminx";
import { skewbSpec } from "../puzzles/poly/skewb";
import { Tower, type TowerShape } from "../puzzles/tower/Tower";
import { VoidCube } from "../puzzles/void/VoidCube";

export interface PuzzleDefinition {
  id: string;
  name: string;
  description: string;
  /** Nhóm hiển thị trong màn chọn Rubik. */
  category: string;
  /** Số nước khi xáo trộn. */
  scrambleLength: number;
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

// Thêm khối mới: đăng ký ở đây, màn chọn Rubik tự cập nhật.
for (const [size, scrambleLength, description] of [
  [2, 11, "Bỏ túi · giải tối ưu"],
  [3, 20, "Tiêu chuẩn · xoay được lớp giữa"],
  [4, 40, "Rubik's Revenge · lớp trong"],
  [5, 60, "Professor's Cube · đủ 5 lớp"],
  [6, 80, "V-Cube 6 · ba lớp mỗi phía"],
  [7, 100, "Khối lớn · đủ 7 lớp"],
] as const) {
  PuzzleRegistry.register({
    id: `cube-${size}x${size}`,
    name: `${size}×${size}`,
    description,
    category: "Khối lập phương",
    scrambleLength,
    create: () => new CubeNxN(size),
  });
}

PuzzleRegistry.register({
  id: "floppy",
  name: "1×3×3",
  description: "Floppy · chỉ xoay nửa vòng",
  category: "Khối đặc biệt",
  scrambleLength: 14,
  create: () => new Floppy(),
});

PuzzleRegistry.register({
  id: "mirror",
  name: "Mirror",
  description: "Một màu · phân biệt bằng kích thước",
  category: "Khối đặc biệt",
  scrambleLength: 20,
  create: () => new MirrorCube(),
});

PuzzleRegistry.register({
  id: "void",
  name: "Void",
  description: "3×3 rỗng ruột · không có mảnh tâm",
  category: "Khối đặc biệt",
  scrambleLength: 20,
  create: () => new VoidCube(),
});

for (const shape of ["2x2x3", "3x3x2"] as TowerShape[]) {
  PuzzleRegistry.register({
    id: `tower-${shape}`,
    name: shape.replace(/x/g, "×"),
    description: shape === "2x2x3" ? "Tháp · ba tầng, tầng giữa xoay được" : "Domino · hai tầng, mặt bên xoay nửa vòng",
    category: "Khối hộp",
    scrambleLength: 24,
    create: () => new Tower(shape),
  });
}

PuzzleRegistry.register({
  id: "pyraminx",
  name: "Pyraminx",
  description: "Tứ diện · bốn đỉnh và hai lớp trên xoay được",
  category: "Khối đa diện",
  scrambleLength: 12,
  create: () => new PolyPuzzle(pyraminxSpec()),
});

PuzzleRegistry.register({
  id: "master-pyraminx",
  name: "Master Pyraminx",
  description: "Tứ diện bốn lớp · ba kiểu xoay mỗi đỉnh",
  category: "Khối đa diện",
  scrambleLength: 20,
  create: () => new PolyPuzzle(pyraminxSpec(4)),
});

PuzzleRegistry.register({
  id: "skewb",
  name: "Skewb",
  description: "Lập phương xoay quanh góc · cắt chéo",
  category: "Khối đa diện",
  scrambleLength: 12,
  create: () => new PolyPuzzle(skewbSpec()),
});

PuzzleRegistry.register({
  id: "dino",
  name: "Dino",
  description: "Chỉ có cạnh · xoay ba cạnh quanh một góc",
  category: "Khối đa diện",
  scrambleLength: 12,
  create: () => new PolyPuzzle(dinoSpec()),
});

PuzzleRegistry.register({
  id: "megaminx",
  name: "Megaminx",
  description: "Thập nhị diện · 12 mặt, xoay mỗi mặt 72°",
  category: "Khối đa diện",
  scrambleLength: 30,
  create: () => new PolyPuzzle(megaminxSpec()),
});
