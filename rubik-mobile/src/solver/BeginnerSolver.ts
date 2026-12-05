import { Cube3x3 } from "../puzzles/cube3x3/Cube3x3";

export interface SolverStep {
  title: string;
  description: string;
  moves: string[];
}

interface SolverResponse {
  id: number;
  success: boolean;
  moves?: string[];
  error?: string;
}

interface PendingRequest {
  resolve: (result: SolverStep) => void;
  reject: (error: Error) => void;
}

export class BeginnerSolver {
  private worker: Worker;

  private requestId = 0;

  private pendingRequests = new Map<number, PendingRequest>();

  constructor() {
    this.worker = new Worker(
      new URL("./solver.worker.ts", import.meta.url),
      { type: "module" }
    );

    this.worker.onmessage = (
      event: MessageEvent<SolverResponse>
    ) => {
      const response = event.data;
      const pending = this.pendingRequests.get(response.id);

      if (!pending) return;

      this.pendingRequests.delete(response.id);

      if (!response.success) {
        pending.reject(
          new Error(response.error ?? "Không thể giải Rubik.")
        );

        return;
      }

      pending.resolve({
        title: "Lời giải Rubik",
        description: "Thực hiện từng nước đi theo thứ tự bên dưới.",
        moves: response.moves ?? [],
      });
    };

    this.worker.onerror = () => {
      for (const pending of this.pendingRequests.values()) {
        pending.reject(
          new Error("Không thể khởi chạy bộ giải trong Worker.")
        );
      }

      this.pendingRequests.clear();
    };
  }

  public getNextStep(cube: Cube3x3): Promise<SolverStep> {
    const state = cube.getState();

    const validationError = Cube3x3.validateState(state);

    if (validationError) {
      return Promise.reject(new Error(validationError));
    }

    if (cube.isSolved()) {
      return Promise.resolve({
        title: "Đã giải hoàn chỉnh",
        description: "Khối Rubik đã ở trạng thái hoàn chỉnh.",
        moves: [],
      });
    }

    let facelets: string;

    try {
      facelets = Cube3x3.stateToFacelets(state);
    } catch (error) {
      return Promise.reject(
        error instanceof Error
          ? error
          : new Error("Trạng thái Rubik không hợp lệ.")
      );
    }

    const id = ++this.requestId;

    return new Promise<SolverStep>((resolve, reject) => {
      this.pendingRequests.set(id, {
        resolve,
        reject,
      });

      this.worker.postMessage({
        id,
        facelets,
      });
    });
  }

  public destroy(): void {
    this.worker.terminate();

    for (const pending of this.pendingRequests.values()) {
      pending.reject(new Error("Bộ giải đã được đóng."));
    }

    this.pendingRequests.clear();
  }
}
