import * as THREE from "three";
import { parseMove } from "../puzzles/cube/CubeNxN";

function arrowShape(length: number, width: number, heads: number): THREE.Shape {
  const half = length / 2;
  const head = width * 1.1;
  const shape = new THREE.Shape();
  shape.moveTo(-half, -width / 4);
  shape.lineTo(half - head * heads, -width / 4);
  for (let i = heads; i > 0; i--) {
    const base = half - head * i;
    shape.lineTo(base, -width * 0.75);
    shape.lineTo(base + head, i === 1 ? 0 : -width / 4);
  }
  for (let i = 1; i <= heads; i++) {
    const base = half - head * i;
    shape.lineTo(base, width * 0.75);
    shape.lineTo(base, width / 4);
  }
  shape.lineTo(-half, width / 4);
  return shape;
}

/** Mũi tên trên bốn mặt quanh lớp cần xoay; hai đầu nhọn nghĩa là nửa vòng. */
export function createHintArrows(
  move: string,
  size: number,
  half: [number, number, number] = [size / 2, size / 2, size / 2]
): THREE.Group {
  const { axis, layer, quarterTurns } = parseMove(move, size);
  const group = new THREE.Group();
  const width = Math.max(0.36, size * 0.085);
  const fill = new THREE.MeshBasicMaterial({ color: 0xff2fd0, side: THREE.DoubleSide });
  const edge = new THREE.MeshBasicMaterial({ color: 0x14001a, side: THREE.DoubleSide });
  const axisVector = new THREE.Vector3().setComponent(axis, 1);

  for (let other = 0; other < 3; other++) {
    if (other === axis) continue;
    for (const sign of [1, -1]) {
      const normal = new THREE.Vector3().setComponent(other, sign);
      const direction = axisVector.clone().cross(normal).multiplyScalar(Math.sign(quarterTurns));
      const side = normal.clone().cross(direction);
      const along = [0, 1, 2].find((i) => i !== axis && i !== other)!;
      const length = half[along] * 1.44;
      const heads = Math.abs(quarterTurns) === 2 ? 2 : 1;
      const geometry = new THREE.ShapeGeometry(arrowShape(length, Math.min(width, length * 0.3), heads));
      const basis = new THREE.Matrix4().makeBasis(direction, side, normal);

      for (const [material, lift, scale] of [[edge, 0.07, 1.35], [fill, 0.09, 1]] as const) {
        const mesh = new THREE.Mesh(geometry, material);
        mesh.quaternion.setFromRotationMatrix(basis);
        mesh.position.copy(normal).multiplyScalar(half[other] + lift).addScaledVector(axisVector, layer);
        mesh.scale.set(scale === 1 ? 1 : 1.06, scale, 1);
        group.add(mesh);
      }
    }
  }

  return group;
}

export function disposeArrows(group: THREE.Group): void {
  group.removeFromParent();
  group.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.geometry.dispose();
      (child.material as THREE.Material).dispose();
    }
  });
}

/** Mũi tên cong quanh một đỉnh: chỉ chiều xoay của nhóm ô; hai vòng là xoay nhiều lớp. */
export function createPolyHint(axis: THREE.Vector3, angle: number, reach: number, big: boolean): THREE.Group {
  const group = new THREE.Group();
  const fill = new THREE.MeshBasicMaterial({ color: 0xff2fd0 });
  const radius = 0.62 + reach * 0.12;
  const rings = big ? [0.5, 0.95] : [0.5];

  for (const lift of rings) {
    const ring = new THREE.Group();
    const sweep = Math.PI * 1.55;
    const points: THREE.Vector3[] = [];
    for (let i = 0; i <= 28; i++) {
      const t = (i / 28) * sweep;
      points.push(new THREE.Vector3(Math.cos(t) * radius, Math.sin(t) * radius, 0));
    }
    // Góc dương là ngược chiều kim đồng hồ khi nhìn từ đỉnh.
    if (angle < 0) points.reverse();

    ring.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 40, 0.075, 8), fill));
    const end = points[points.length - 1];
    const tangent = end.clone().sub(points[points.length - 3]).normalize();
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.42, 14), fill);
    head.position.copy(end);
    head.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tangent);
    ring.add(head);

    ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), axis);
    ring.position.copy(axis).multiplyScalar(reach + lift);
    group.add(ring);
  }

  return group;
}
