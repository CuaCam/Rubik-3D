declare module "cubejs" {
  class Cube {
    constructor(state?: unknown);

    static fromString(facelets: string): Cube;

    static initSolver(): void;

    solve(maxDepth?: number): string | null;

    move(algorithm: string): Cube;

    isSolved(): boolean;
  }

  export default Cube;
}

declare module "cubejs/lib/solve";
