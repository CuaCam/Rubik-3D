import type { CubeKind } from "../puzzles/cube/CubeNxN";
import { solve } from "./solve";

self.onmessage = (event: MessageEvent<{ id: number; size: number; state: number[]; kind: CubeKind }>) => {
  const { id, size, state, kind } = event.data;

  try {
    self.postMessage({ id, moves: solve(size, state, kind) });
  } catch (error) {
    self.postMessage({
      id,
      error: error instanceof Error ? error.message : "Lỗi không xác định.",
    });
  }
};
