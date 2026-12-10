import type { CubeKind, Vec3 } from "../puzzles/cube/CubeNxN";

interface Pending {
  resolve: (moves: string[]) => void;
  reject: (error: Error) => void;
}

/** Gửi yêu cầu giải sang Web Worker. */
export class SolverClient {
  private worker!: Worker;
  private nextId = 0;
  private pending = new Map<number, Pending>();

  constructor() {
    this.start();
  }

  public solve(size: number, state: number[], kind: CubeKind, dims: Vec3, variant?: string): Promise<string[]> {
    const id = ++this.nextId;

    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.worker.postMessage({ id, size, state, kind, dims, variant });
    });
  }

  private start(): void {
    this.worker = new Worker(new URL("./solver.worker.ts", import.meta.url), { type: "module" });

    this.worker.onmessage = ({ data }) => {
      const request = this.pending.get(data.id);
      this.pending.delete(data.id);
      if (data.error) request?.reject(new Error(data.error));
      else request?.resolve(data.moves);
    };

    this.worker.onerror = () => {
      this.pending.forEach((p) => p.reject(new Error("Bộ giải gặp sự cố, hãy thử lại.")));
      this.pending.clear();
      this.worker.terminate();
      this.start();
    };
  }
}
