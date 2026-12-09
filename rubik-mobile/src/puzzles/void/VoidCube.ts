import { CubeNxN, type CubeKind } from "../cube/CubeNxN";

/**
 * Void cube: 3x3 không có mảnh tâm. Logic dùng lại 3x3 (tâm vẫn được theo dõi
 * ngầm, nên bộ giải 3x3 chạy được); khối chỉ khác ở phần hiển thị.
 */
export class VoidCube extends CubeNxN {
  public override readonly kind: CubeKind = "void";

  constructor() {
    super(3);
  }

  public override get hollow(): boolean {
    return true;
  }

  public override get centersFixed(): boolean {
    return false;
  }
}
