import { describe, expect, it } from "vitest";
import { PolyPuzzle } from "../src/puzzles/poly/PolyPuzzle";
import { pyraminxSpec } from "../src/puzzles/poly/pyraminx";
import { dinoSpec } from "../src/puzzles/poly/dino";
import { skewbSpec } from "../src/puzzles/poly/skewb";
import { solve } from "../src/solver/solve";
import { pathFromHistory } from "../src/solver/historyPath";

const makers = { pyraminx: pyraminxSpec, skewb: skewbSpec, dino: dinoSpec } as const;

for (const [id, make] of Object.entries(makers)) {
  describe(id, () => {
    const create = () => new PolyPuzzle(make());

    it("số ô và số nước đúng", () => {
      const p = create();
      expect(p.getState().length).toBe(id === "pyraminx" ? 36 : id === "dino" ? 24 : 30);
      expect(p.getAvailableMoves().length).toBe(id === "pyraminx" ? 16 : 8);
    });

    it("xoay ba lần trở về, nước ngược hoàn tác", () => {
      for (const move of create().getAvailableMoves().filter((m) => !m.endsWith("'"))) {
        const p = create();
        p.applySequence([move, move, move]);
        expect(p.isSolved()).toBe(true);
        p.applyMove(move);
        expect(p.isSolved()).toBe(false);
        p.applyMove(`${move}'`);
        expect(p.isSolved()).toBe(true);
      }
    });

    it("giải được các thế xáo trộn", () => {
      for (let i = 0; i < 25; i++) {
        const p = create();
        p.scramble(30);
        const solution = solve(3, p.getState(), "poly", undefined, id);
        p.applySequence(solution);
        expect(p.isSolved()).toBe(true);
        expect(solution.length).toBeLessThanOrEqual(id === "pyraminx" ? 15 : 12);
      }
    }, 120000);

    it("giữ nguyên khối đã giải", () => {
      expect(solve(3, create().getState(), "poly", undefined, id)).toEqual([]);
    });
  });
}
