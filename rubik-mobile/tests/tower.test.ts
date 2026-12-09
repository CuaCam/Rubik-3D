import { describe, expect, it } from "vitest";
import { Tower, type TowerShape } from "../src/puzzles/tower/Tower";
import { VoidCube } from "../src/puzzles/void/VoidCube";
import { solve } from "../src/solver/solve";
import { invertMove } from "../src/core/History";

for (const shape of ["2x2x3", "3x3x2"] as TowerShape[]) {
  describe(`Tower ${shape}`, () => {
    it("mỗi nước đi rồi nước ngược lại trở về trạng thái đã giải", () => {
      const t = new Tower(shape);
      for (const m of t.getAvailableMoves()) {
        t.reset();
        t.applyMove(m);
        t.applyMove(invertMove(m));
        expect(t.isSolved()).toBe(true);
      }
    });

    it("giải được trạng thái xáo trộn", () => {
      const t = new Tower(shape);
      const moves = t.getAvailableMoves();
      for (let i = 0; i < 6; i++) t.applyMove(moves[(i * 7 + 3) % moves.length]);
      const solution = solve(3, t.getState(), "tower", t.dims);
      t.applySequence(solution);
      expect(t.isSolved()).toBe(true);
    });
  });
}

describe("Void cube", () => {
  it("giải như 3x3", () => {
    const v = new VoidCube();
    v.applySequence(["R", "U", "F'", "L2"]);
    v.applySequence(solve(3, v.getState(), "void"));
    expect(v.isSolved()).toBe(true);
  });
});
