import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { CubeView, type StickerHit } from "../src/view/CubeView";
import { PolyPuzzle } from "../src/puzzles/poly/PolyPuzzle";
import { pyraminxSpec } from "../src/puzzles/poly/pyraminx";
import { skewbSpec } from "../src/puzzles/poly/skewb";
import { dinoSpec } from "../src/puzzles/poly/dino";
import { megaminxSpec } from "../src/puzzles/poly/megaminx";

const specs = { pyraminx: pyraminxSpec, master: () => pyraminxSpec(4), skewb: skewbSpec, dino: dinoSpec, megaminx: megaminxSpec } as const;

/** CubeView không cần WebGL: chỉ cần root và camera cho phần tính hướng vuốt. */
function fakeView(cube: PolyPuzzle, rotation: THREE.Euler) {
  const view = Object.create(CubeView.prototype) as any;
  view.cube = cube;
  view.root = new THREE.Group();
  view.root.rotation.copy(rotation);
  view.camera = new THREE.PerspectiveCamera(40, 0.55, 0.1, 100);
  view.camera.position.set(0, 0, 11);
  view.camera.updateMatrixWorld(true);
  view.root.updateMatrixWorld(true);
  return view as { polySwipe(c: PolyPuzzle, h: StickerHit, s: THREE.Vector2): string | null; root: THREE.Group; camera: THREE.Camera };
}

const rng = (() => { let s = 12345; return () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296); })();

for (const [id, make] of Object.entries(specs)) {
  describe(`vuốt ${id}`, () => {
    it("vuốt đúng hướng gần như luôn ra đúng nước, lệch hướng thì bỏ qua thay vì xoay nhầm", () => {
      const cube = new PolyPuzzle(make());
      let near = 0, nearTotal = 0, nearWrong = 0, exact = 0, exactTotal = 0, exactWrong = 0, wrong = 0, offTotal = 0;

      for (let trial = 0; trial < 40; trial++) {
        const view = fakeView(cube, new THREE.Euler(rng() * 6.28, rng() * 6.28, rng() * 6.28));
        const camDir = new THREE.Vector3(0, 0, 1);

        cube.spec.stickers.forEach((sticker, index) => {
          const normal = new THREE.Vector3(...sticker.normal).transformDirection(view.root.matrixWorld);
          if (normal.dot(camDir) < 0.5) return; // chỉ các ô quay rõ về phía người chơi
          const position = new THREE.Vector3(...sticker.center);
          const hit: StickerHit = { position, normal: new THREE.Vector3(...sticker.normal), index };
          const project = (v: THREE.Vector3) => view.root.localToWorld(v.clone()).project(view.camera);
          const from = project(position);

          const candidates = cube.getAvailableMoves().filter((m) => cube.polyTurn(m).indices.includes(index));
          const dist = (m: string) => position.distanceTo((view as any).polyVertex(cube, m));
          const nearest = Math.min(...candidates.map(dist));

          for (const move of candidates) {
            const { axis, angle } = cube.polyTurn(move);
            const tangent = new THREE.Vector3(...axis).cross(position).multiplyScalar(Math.sign(angle));
            const to = project(position.clone().addScaledVector(tangent, 0.3));
            const base = new THREE.Vector2((to.x - from.x) * 0.55, from.y - to.y).normalize();

            for (const offset of [0, 0.44, -0.44]) {
              const c = Math.cos(offset), s = Math.sin(offset);
              const swipe = new THREE.Vector2(base.x * c - base.y * s, base.x * s + base.y * c);
              const got = view.polySwipe(cube, hit, swipe);
              const sameTurn = got !== null && cube.polyTurn(got).axis.join() === axis.join()
                && Math.sign(cube.polyTurn(got).angle) === Math.sign(angle);
              if (offset === 0 && dist(move) < nearest + 1e-6) { nearTotal++; if (sameTurn) near++; else if (got !== null) nearWrong++; }
              if (offset === 0) { exactTotal++; if (sameTurn) exact++; else if (got !== null) exactWrong++; }
              else { offTotal++; if (got !== null && !sameTurn) wrong++; }
            }
          }
        });
      }

      console.log(`${id}: [cầm gần đỉnh muốn xoay] đúng ${(100 * near / nearTotal).toFixed(1)}%, nhầm ${(100 * nearWrong / nearTotal).toFixed(1)}% | đúng hướng ${(100 * exact / exactTotal).toFixed(1)}%, vuốt đúng hướng nhưng ra nước khác ${(100 * exactWrong / exactTotal).toFixed(1)}%, lệch ±25° nhầm ${(100 * wrong / offTotal).toFixed(1)}%`);
      // Một số ô thuộc hai phép xoay nhìn gần giống nhau trên màn hình: bỏ qua là đúng.
      // Điều quan trọng là không xoay nhầm.
      // Megaminx: mỗi ô nằm trong lớp của nhiều mặt nên vuốt thường không rõ; bàn nút là cách chính.
      expect(exact / exactTotal).toBeGreaterThan(id === "megaminx" ? 0.3 : 0.55);
      expect(exactWrong / exactTotal).toBeLessThan(0.02);
      expect(wrong / offTotal).toBeLessThan(0.08);
    });
  });
}
