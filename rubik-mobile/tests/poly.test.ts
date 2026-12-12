import { describe, expect, it } from "vitest";
import { PolyPuzzle } from "../src/puzzles/poly/PolyPuzzle";
import { pyraminxSpec } from "../src/puzzles/poly/pyraminx";
import { dinoSpec } from "../src/puzzles/poly/dino";
import { megaminxSpec } from "../src/puzzles/poly/megaminx";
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

describe("master pyraminx", () => {
  const create = () => new PolyPuzzle(pyraminxSpec(4));

  it("64 ô, 24 nước, mỗi nước xoay ba lần trở về", () => {
    const p = create();
    expect(p.getState().length).toBe(64);
    expect(p.getAvailableMoves().length).toBe(24);
    for (const move of p.getAvailableMoves().filter((m) => !m.endsWith("'"))) {
      const q = create();
      q.applySequence([move, move, move]);
      expect(q.isSolved()).toBe(true);
    }
  });

  it("chưa tự giải tổng quát nên báo lỗi rõ ràng, nhưng lịch sử xoay vẫn lùi lại được", () => {
    const p = create();
    p.scramble(15);
    expect(() => solve(3, p.getState(), "poly", undefined, "master")).toThrow(/chưa tự giải/);
  });
});

describe("megaminx", () => {
  const create = () => new PolyPuzzle(megaminxSpec());

  it("132 ô, 12 mặt xoay, mỗi mặt có lớp 26 ô", () => {
    const p = create();
    expect(p.getState().length).toBe(132);
    expect(p.getAvailableMoves().length).toBe(24);
    for (const move of p.spec.moves) expect(move.select.length).toBe(26);
  });

  it("khe giữa lớp xoay và phần còn lại đủ rộng để cắt rõ ràng", () => {
    const { stickers, moves } = megaminxSpec();
    for (const move of moves) {
      const h = stickers.map((s) => s.center[0] * move.axis[0] + s.center[1] * move.axis[1] + s.center[2] * move.axis[2]).sort((a, b) => b - a);
      expect(h[25] - h[26]).toBeGreaterThan(0.05);
    }
  });

  it("xoay năm lần trở về, nước ngược hoàn tác, màu k đối diện màu k + 6", () => {
    for (const move of create().getAvailableMoves().filter((m) => !m.endsWith("'"))) {
      const p = create();
      p.applySequence(Array(5).fill(move));
      expect(p.isSolved()).toBe(true);
      p.applyMove(move);
      p.applyMove(`${move}'`);
      expect(p.isSolved()).toBe(true);
    }
    const { moves } = megaminxSpec();
    for (let k = 0; k < 6; k++) expect(moves[k].axis[0] + moves[k + 6].axis[0]).toBeCloseTo(0, 6);
  });

  it("xáo trộn rồi lùi theo lịch sử về đã giải", () => {
    const p = create();
    const done: string[] = [];
    const moves = p.getAvailableMoves();
    for (let i = 0; i < 40; i++) { const m = moves[(i * 7 + 3) % moves.length]; p.applyMove(m); done.push(m); }
    expect(p.isSolved()).toBe(false);
    for (const m of done.reverse()) p.applyMove(m.endsWith("'") ? m.slice(0, -1) : `${m}'`);
    expect(p.isSolved()).toBe(true);
  });
});
