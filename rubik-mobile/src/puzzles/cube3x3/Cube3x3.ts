import { CubeNxN } from "../cube/CubeNxN";

export class Cube3x3 extends CubeNxN {
  constructor() {
    super(3);
  }

  public static createSolvedState(): number[] {
    return CubeNxN.solvedState(3);
  }
}
