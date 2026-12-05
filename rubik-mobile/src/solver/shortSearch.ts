/**
 * Tìm lời giải ngắn nhất cho khối chỉ cách đích vài nước (tối đa 5),
 * bằng cách tìm từ hai đầu: 2 nước từ khối đã giải, 3 nước từ trạng thái hiện tại.
 */
import { CubeNxN } from "../puzzles/cube/CubeNxN";
import { invertMove } from "../core/History";

const BACKWARD = 2;
const FORWARD = 3;

interface Tables {
  moves: Array<{ name: string; layer: string; permutation: number[] }>;
  /** Trạng thái gần đích → các nước đưa nó về đã giải. */
  near: Map<string, string[]>;
}

const cache = new Map<number, Tables>();
const keyOf = (state: number[]) => String.fromCharCode(...state);
const turn = (state: number[], permutation: number[]) => {
  const next = new Array<number>(state.length);
  for (let i = 0; i < state.length; i++) next[i] = state[permutation[i]];
  return next;
};
const layerOf = (move: string) => move.replace(/['2]$/, "");

function tablesFor(size: number): Tables {
  const cached = cache.get(size);
  if (cached) return cached;

  const cube = new CubeNxN(size);
  const identity = cube.getState().map((_, i) => i);
  const moves = cube.getAvailableMoves().map((name) => {
    cube.setState(identity);
    cube.applyMove(name);
    return { name, layer: layerOf(name), permutation: cube.getState() };
  });

  const solved = CubeNxN.solvedState(size);
  const near = new Map<string, string[]>([[keyOf(solved), []]]);
  let frontier: Array<[number[], string[]]> = [[solved, []]];

  for (let depth = 0; depth < BACKWARD; depth++) {
    const next: typeof frontier = [];
    for (const [state, path] of frontier) {
      for (const move of moves) {
        const turned = turn(state, move.permutation);
        const key = keyOf(turned);
        if (near.has(key)) continue;
        const back = [invertMove(move.name), ...path];
        near.set(key, back);
        next.push([turned, back]);
      }
    }
    frontier = next;
  }

  const tables = { moves, near };
  cache.set(size, tables);
  return tables;
}

/** Trả về null nếu khối cách đích hơn 5 nước. */
export function shortSearch(size: number, state: number[]): string[] | null {
  const { moves, near } = tablesFor(size);
  const path: string[] = [];

  // Tăng dần độ sâu để lời giải tìm được đầu tiên là ngắn nhất.
  const visit = (current: number[], remaining: number, previous: string): string[] | null => {
    if (remaining === 0) {
      const rest = near.get(keyOf(current));
      return rest ? [...path, ...rest] : null;
    }
    for (const move of moves) {
      if (move.layer === previous) continue;
      path.push(move.name);
      const found = visit(turn(current, move.permutation), remaining - 1, move.layer);
      path.pop();
      if (found) return found;
    }
    return null;
  };

  for (let depth = 0; depth <= FORWARD; depth++) {
    const found = visit(state, depth, "");
    if (found) return found;
  }

  return null;
}
