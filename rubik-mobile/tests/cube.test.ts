import Cube from "cubejs";
import { describe, expect, it } from "vitest";
import { History, invertMove } from "../src/core/History";
import { PuzzleRegistry } from "../src/core/PuzzleRegistry";
import { FACES } from "../src/puzzles/cube/CubeNxN";
import { Settings } from "../src/core/Settings";
import { Cube3x3 } from "../src/puzzles/cube3x3/Cube3x3";
import { validateState } from "../src/puzzles/cube/validate";
import { solve } from "../src/solver/solve";

const facelets = (state: number[]) => state.map((c) => FACES[c]).join("");

describe("Cube 3x3", () => {
  it("mọi nước đi khớp với cubejs", () => {
    for (const move of new Cube3x3().getAvailableMoves().filter((m) => !/^[MES]/.test(m))) {
      const cube = new Cube3x3();
      cube.applyMove(move);
      const reference = new Cube() as any;
      reference.move(move);
      expect(facelets(cube.getState()), move).toBe(reference.asString());
    }
  });

  it("chấp nhận mọi trạng thái xáo trộn", () => {
    for (let i = 0; i < 200; i++) {
      const cube = new Cube3x3();
      cube.scramble(25);
      expect(validateState(cube.getState(), 3)).toBeNull();
    }
  });

  it("từ chối khối bị lắp sai", () => {
    const swap = (pairs: [number, number][]) => {
      const s = Cube3x3.createSolvedState();
      const copy = [...s];
      for (const [to, from] of pairs) s[to] = copy[from];
      return validateState(s, 3);
    };
    // lật một cạnh UF
    expect(swap([[7, 19], [19, 7]])).toMatch(/cạnh/);
    // xoay một góc URF
    expect(swap([[8, 9], [9, 20], [20, 8]])).toMatch(/góc/);
    // đổi chỗ hai cạnh UF và UR
    expect(swap([[19, 10], [10, 19]])).toMatch(/đổi chỗ/);
  });
});

describe.each(PuzzleRegistry.getAll())("$id", (definition) => {
  it("nước đi + nghịch đảo trả về trạng thái cũ", () => {
    const cube = definition.create();
    cube.scramble(30);
    const before = cube.getState();

    for (const move of cube.getAvailableMoves()) {
      cube.applyMove(move);
      expect(cube.getState(), move).not.toEqual(before);
      cube.applyMove(invertMove(move));
      expect(cube.getState(), move).toEqual(before);
    }
  });

  it("xoay bốn lần trở về đã giải", () => {
    const cube = definition.create();
    for (const move of cube.getAvailableMoves().filter((m) => !/['2]$/.test(m))) {
      for (let i = 0; i < 4; i++) cube.applyMove(move);
      expect(cube.isSolved()).toBe(true);
    }
  });
});

describe("History", () => {
  it("hoàn tác, làm lại, và xoá nhánh làm lại khi có nước mới", () => {
    const history = new History();
    history.push({ kind: "move", move: "R" });
    history.push({ kind: "move", move: "U" });
    expect(history.undo()).toEqual({ kind: "move", move: "U" });
    expect(history.redo()).toEqual({ kind: "move", move: "U" });
    history.undo();
    history.push({ kind: "move", move: "F" });
    expect(history.canRedo).toBe(false);
  });
});

describe("lớp giữa 3x3", () => {
  it("M E S tương đương hai lớp ngoài cộng xoay cả khối", () => {
    for (const [slice, equivalent] of [["M", "L' R x'"], ["E", "D' U y'"], ["S", "F' B z"]]) {
      const cube = new Cube3x3();
      cube.applyMove(slice);
      const reference = new Cube() as any;
      reference.move(equivalent);
      expect(facelets(cube.getState()), slice).toBe(reference.asString());
    }
  });
});

describe.each(PuzzleRegistry.getAll())("bộ giải $id", (definition) => {
  it("giải được các trạng thái ngẫu nhiên", () => {
    for (let i = 0; i < 40; i++) {
      const cube = definition.create();
      const moves = cube.getAvailableMoves(); // gồm cả lớp giữa
      for (let k = 0; k < 60; k++) cube.applyMove(moves[Math.floor(Math.random() * moves.length)]);
      expect(validateState(cube.getState(), cube.size)).toBeNull();
      const solution = solve(cube.size, cube.getState());
      cube.applySequence(solution);
      expect(cube.isSolved()).toBe(true);
      if (cube.size === 2) expect(solution.length).toBeLessThanOrEqual(11);
    }
  }, 120000);

  it("khối đã giải không cần nước nào", () => {
    const cube = definition.create();
    expect(solve(cube.size, cube.getState())).toEqual([]);
  });
});

describe("nhập sai", () => {
  it("2x2 và 4x4 từ chối góc bị xoay, cạnh bị lật", () => {
    for (const size of [2, 4, 5]) {
      const s = PuzzleRegistry.get(`cube-${size}x${size}`).create().getState();
      const area = size * size;
      s[0] = 1; s[area] = 0;
      expect(validateState(s, size)).not.toBeNull();
    }
  });
});

describe("Settings", () => {
  it("nhớ lựa chọn và bỏ qua dữ liệu hỏng", () => {
    const data = new Map<string, string>();
    const storage = {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => void data.set(k, v),
    };
    const first = new Settings(storage);
    expect([first.get("sound"), first.get("powerSave")]).toEqual([true, false]);
    first.set("sound", false);
    expect(new Settings(storage).get("sound")).toBe(false);
    data.set("rubik3d.settings", "hỏng");
    expect(new Settings(storage).get("sound")).toBe(true);
  });
});
