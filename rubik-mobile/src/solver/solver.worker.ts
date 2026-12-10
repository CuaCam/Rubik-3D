import type { CubeKind, Vec3 } from "../puzzles/cube/CubeNxN";
import { solve } from "./solve";

self.onmessage = (event: MessageEvent<{ id: number; size: number; state: number[]; kind: CubeKind; dims: Vec3; variant?: string }>) => {
  const { id, size, state, kind, dims, variant } = event.data;

  try {
    self.postMessage({ id, moves: solve(size, state, kind, dims, variant) });
  } catch (error) {
    self.postMessage({
      id,
      error: error instanceof Error ? error.message : "Lỗi không xác định.",
    });
  }
};
