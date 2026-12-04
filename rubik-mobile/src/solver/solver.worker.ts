import Cube from "cubejs";
import "cubejs/lib/solve";

interface SolverRequest {
  id: number;
  facelets: string;
}

interface SolverResponse {
  id: number;
  success: boolean;
  moves?: string[];
  error?: string;
}

let solverInitialized = false;

self.onmessage = (event: MessageEvent<SolverRequest>) => {
  const { id, facelets } = event.data;

  try {
    if (!solverInitialized) {
      Cube.initSolver();
      solverInitialized = true;
    }

    if (facelets.length !== 54) {
      throw new Error("Chuỗi trạng thái Rubik không hợp lệ.");
    }

    const cube = Cube.fromString(facelets);

    const solution = cube.solve(22);

    if (solution === null) {
      throw new Error("Không tìm được lời giải cho trạng thái này.");
    }

    const moves = solution.trim()
      ? solution.trim().split(/\s+/)
      : [];

    // Kiểm tra lời giải trước khi gửi về giao diện.
    const verificationCube = Cube.fromString(facelets);

    if (moves.length > 0) {
      verificationCube.move(moves.join(" "));
    }

    if (!verificationCube.isSolved()) {
      throw new Error(
        "Bộ giải trả về chuỗi nước đi không giải được trạng thái này."
      );
    }

    const response: SolverResponse = {
      id,
      success: true,
      moves,
    };

    self.postMessage(response);
  } catch (error) {
    const response: SolverResponse = {
      id,
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Lỗi không xác định trong Worker.",
    };

    self.postMessage(response);
  }
};
