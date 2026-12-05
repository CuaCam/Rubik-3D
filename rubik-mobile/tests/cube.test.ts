import Cube from "cubejs";
import { describe, expect, it } from "vitest";
import { History, invertMove } from "../src/core/History";
import { PuzzleRegistry } from "../src/core/PuzzleRegistry";
import { FACES } from "../src/puzzles/cube/CubeNxN";
import { Cube3x3 } from "../src/puzzles/cube3x3/Cube3x3";

const facelets = (state: number[]) => state.map((c) => FACES[c]).join("");

describe("Cube 3x3", () => {
  it("mọi nước đi khớp với cubejs", () => {
    for (const move of new Cube3x3().getAvailableMoves()) {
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
      expect(Cube3x3.validateState(cube.getState())).toBeNull();
    }
  });

  it("từ chối khối bị lắp sai", () => {
    const swap = (pairs: [number, number][]) => {
      const s = Cube3x3.createSolvedState();
      const copy = [...s];
      for (const [to, from] of pairs) s[to] = copy[from];
      return Cube3x3.validateState(s);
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
