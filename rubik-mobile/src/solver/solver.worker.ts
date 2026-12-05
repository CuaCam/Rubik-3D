import { solve } from "./solve";

self.onmessage = (event: MessageEvent<{ id: number; size: number; state: number[] }>) => {
  const { id, size, state } = event.data;

  try {
    self.postMessage({ id, moves: solve(size, state) });
  } catch (error) {
    self.postMessage({
      id,
      error: error instanceof Error ? error.message : "Lỗi không xác định.",
    });
  }
};
