import Cube from "cubejs";
import { describe, expect, it } from "vitest";
import { History, invertMove } from "../src/core/History";
import { PuzzleRegistry } from "../src/core/PuzzleRegistry";
import { FACES } from "../src/puzzles/cube/CubeNxN";
import { Settings } from "../src/core/Settings";
import { Cube3x3 } from "../src/puzzles/cube3x3/Cube3x3";
import { validateState } from "../src/puzzles/cube/validate";
import { solve } from "../src/solver/solve";
import { EN } from "../src/i18n/en";
import { setLanguage, translateMessage } from "../src/i18n/i18n";
import { lessonMoves, lessonsFor, lessonState } from "../src/learn/lessons";
import { advance } from "../src/learn/progress";
import { CubeNxN } from "../src/puzzles/cube/CubeNxN";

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
    for (let i = 0; i < (definition.create().size > 5 ? 8 : 40); i++) {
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
    for (const size of [2, 4, 5, 6, 7]) {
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

describe("bài học", () => {
  it.each([2, 3, 4, 5, 6, 7])("làm theo công thức thì giải xong (%i)", (size) => {
    for (const lesson of lessonsFor(size)) {
      const cube = new CubeNxN(size);
      cube.setState(lessonState(size, lesson));
      expect(cube.isSolved(), lesson.title).toBe(false);
      cube.applySequence(lessonMoves(lesson));
      expect(cube.isSolved(), lesson.title).toBe(true);
    }
  });

  /** Các ô (theo mặt) bị công thức làm đổi trên khối đã giải. */
  const changed = (size: number, algorithm: string) => {
    const cube = new CubeNxN(size);
    const ids = cube.getState().map((_, i) => i);
    cube.setState(ids);
    cube.applySequence(algorithm.split(" "));
    return cube.getState().flatMap((from, to) => (from === to ? [] : [to]));
  };

  it("công thức tầng cuối 3x3 giữ nguyên hai tầng dưới", () => {
    const solved = CubeNxN.solvedState(3);
    for (const lesson of lessonsFor(3).slice(3)) {
      const cube = new CubeNxN(3);
      cube.applySequence(lessonMoves(lesson));
      cube.getState().forEach((color, i) => {
        const face = Math.floor(i / 9);
        const lower = face === 3 || ([1, 2, 4, 5].includes(face) && i % 9 >= 3);
        if (lower) expect(color, lesson.title).toBe(solved[i]);
      });
    }
  });

  it("công thức parity 4x4 chỉ lật một cặp cạnh", () => {
    const parity = lessonsFor(4).at(-1)!;
    const cube = new CubeNxN(4);
    cube.applySequence(lessonMoves(parity));
    expect(cube.getState().filter((c, i) => c !== Math.floor(i / 16))).toHaveLength(4);
    expect(changed(4, parity.algorithm).length).toBeGreaterThanOrEqual(4);
  });

  it("nửa vòng làm được bằng hai lần vuốt", () => {
    expect(advance(["U2", "R"], "U'")).toEqual(["U'", "R"]);
    expect(advance(["U'", "R"], "U'")).toEqual(["R"]);
    expect(advance(["U", "R"], "F")).toBeNull();
  });
});

describe("tiếng Anh", () => {
  it("mọi chữ của bài học và lỗi đều có bản dịch", () => {
    for (const size of [2, 3, 4, 5]) {
      for (const { title, text } of lessonsFor(size)) {
        expect(EN[title], title).toBeTruthy();
        expect(EN[text], text).toBeTruthy();
      }
    }
    for (const p of PuzzleRegistry.getAll()) expect(EN[p.description], p.description).toBeTruthy();
    setLanguage("en");
    expect(translateMessage(validateState([0], 3)!)).toMatch(/exactly 54/);
    setLanguage("vi");
  });
});
