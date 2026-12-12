import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { FACE_AXES, type Axis, type CubeNxN } from "../puzzles/cube/CubeNxN";
import { FACE_COLORS, FACE_SYMBOLS } from "./colors";
import { ConvexGeometry } from "three/examples/jsm/geometries/ConvexGeometry.js";
import { PolyPuzzle } from "../puzzles/poly/PolyPuzzle";
import { createHintArrows, createPolyHint, disposeArrows } from "./hintArrows";
import { pieceBox, piecePoses } from "../puzzles/mirror/MirrorCube";

export const MIN_ZOOM = 0.6;
export const MAX_ZOOM = 1.5;

const AXIS_NAMES = ["x", "y", "z"] as const;

export interface StickerHit {
  position: THREE.Vector3;
  normal: THREE.Vector3;
  /** Chỉ số ô màu (khối đa diện). */
  index?: number;
}

/** Phần hiển thị 3D, dùng chung cho mọi khối NxN. */
export class CubeView {
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
  private renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  private root = new THREE.Group();
  private pivot = new THREE.Group();
  private raycaster = new THREE.Raycaster();
  private cubies: THREE.Mesh[] = [];
  private extras: THREE.Mesh[] = [];
  private labels: THREE.Sprite[] = [];
  private stickers: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>[] = [];
  private cube!: CubeNxN;
  private zoom = 1;
  private arrows: THREE.Group | null = null;
  private arrowMove: string | null = null;
  private mirrorShapes = new Map<string, THREE.BufferGeometry>();
  private symbolTextures = new Map<string, THREE.Texture>();
  private frameRequested = false;
  private powerSave = false;
  private lastRenderTime = 0;
  public isAnimating = false;

  constructor(private readonly container: HTMLElement) {
    this.applyPixelRatio();
    container.appendChild(this.renderer.domElement);

    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x6b7280, 2.2));
    const light = new THREE.DirectionalLight(0xffffff, 1);
    light.position.set(5, 8, 7);
    this.scene.add(light, this.root);
    this.root.add(this.pivot);

    this.camera.position.set(4.8, 4.4, 5.4).setLength(14);
    this.camera.lookAt(0, 0, 0);

    new ResizeObserver(() => this.resize()).observe(container);
  }

  public get element(): HTMLCanvasElement {
    return this.renderer.domElement;
  }

  public setCube(cube: CubeNxN): void {
    this.showHint(null);
    this.cube = cube;
    this.clear();

    if (cube instanceof PolyPuzzle) {
      this.buildPoly(cube);
      return;
    }

    const body = new RoundedBoxGeometry(0.98, 0.98, 0.98, 3, 0.1);
    const bodyMaterial = new THREE.MeshStandardMaterial({ color: 0x10131a, roughness: 0.55 });
    const plate = new RoundedBoxGeometry(0.82, 0.82, 0.04, 3, 0.019);
    const byKey = new Map<string, THREE.Mesh>();

    for (const position of cube.cubiePositions()) {
      const [x, y, z] = position;
      if (cube.kind === "mirror") {
        this.addMirrorCubie(new THREE.Vector3(x, y, z), byKey);
        continue;
      }
      const cubie = new THREE.Mesh(body, bodyMaterial);
      cubie.position.set(x, y, z);
      cubie.userData.home = new THREE.Vector3(x, y, z);
      // Khối rỗng ruột: ẩn các mảnh tâm.
      cubie.visible = !(cube.hollow && position.filter((v) => v === 0).length >= 2);
      byKey.set(`${x},${y},${z}`, cubie);
      this.cubies.push(cubie);
      this.root.add(cubie);
    }

    for (const { face, position } of cube.kind === "mirror" ? [] : cube.layout()) {
      const normal = new THREE.Vector3();
      normal.setComponent(FACE_AXES[face].axis, FACE_AXES[face].sign);

      const sticker = new THREE.Mesh(plate, new THREE.MeshStandardMaterial({ roughness: 0.35 }));
      sticker.position.copy(normal).multiplyScalar(0.49);
      sticker.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
      sticker.userData.normal = normal;
      byKey.get(position.join(","))!.add(sticker);
      this.stickers.push(sticker);
    }

    this.applyScale();
    this.sync();
  }

  private polyBody(points: THREE.Vector3[], inset: number): THREE.Mesh {
    const shrink = 1 - 0.012 / inset;
    const geometry = new ConvexGeometry(points.map((p) => p.clone().multiplyScalar(shrink)));
    return new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color: 0x10131a, roughness: 0.55 }));
  }

  private buildPoly(cube: PolyPuzzle): void {
    const { spec } = cube;
    const body = this.polyBody(spec.body.map((p) => new THREE.Vector3(...p)), spec.inset);
    this.extras.push(body);
    this.root.add(body);

    for (const { center, normal, polygon } of spec.stickers) {
      const c = new THREE.Vector3(...center);
      const n = new THREE.Vector3(...normal);
      const vertices = polygon.map((p) => new THREE.Vector3(...p).sub(c).multiplyScalar(0.88).add(c).addScaledVector(n, 0.012));
      const positions: number[] = [];
      const middle = c.clone().addScaledVector(n, 0.012);
      vertices.forEach((v, i) => {
        const next = vertices[(i + 1) % vertices.length];
        positions.push(...middle.toArray(), ...v.toArray(), ...next.toArray());
      });
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
      geometry.computeVertexNormals();
      const sticker = new THREE.Mesh(
        geometry,
        new THREE.MeshStandardMaterial({ roughness: 0.35, side: THREE.DoubleSide })
      );
      sticker.userData.index = this.stickers.length;
      this.stickers.push(sticker);
      this.root.add(sticker);
    }

    // Chấm trắng đánh dấu các đỉnh xoay.
    const seen = new Set<string>();
    for (const move of spec.moves) {
      const key = move.axis.map((v) => v.toFixed(3)).join();
      if (seen.has(key)) continue;
      seen.add(key);
      const dot = new THREE.Mesh(
        new THREE.SphereGeometry(0.075, 14, 10),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 })
      );
      dot.position.copy(this.polyVertex(cube, move.name)).addScaledVector(new THREE.Vector3(...move.axis), 0.03);
      this.extras.push(dot);
      this.root.add(dot);

      // Nhãn chữ cạnh đỉnh, khớp với tên nút trên bàn nút nước đi.
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 64;
      const ctx = canvas.getContext("2d")!;
      ctx.font = "bold 44px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineWidth = 7;
      ctx.strokeStyle = "rgba(5,7,12,0.9)";
      ctx.strokeText(move.name.toUpperCase(), 32, 34);
      ctx.fillStyle = "#ffffff";
      ctx.fillText(move.name.toUpperCase(), 32, 34);
      const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false }));
      label.scale.setScalar(0.5);
      label.position.copy(dot.position).addScaledVector(new THREE.Vector3(...move.axis), 0.34);
      this.labels.push(label);
      this.root.add(label);
    }

    this.applyScale();
    this.sync();
  }

  /** Mảnh mirror đặt tại gốc; hình dạng và hướng được gán khi sync. */
  private addMirrorCubie(slot: THREE.Vector3, byKey: Map<string, THREE.Mesh>): void {
    const material = (byKey.values().next().value?.material as THREE.Material | undefined)
      ?? new THREE.MeshStandardMaterial({ color: 0xd3d9e4, metalness: 0.35, roughness: 0.32 });
    const cubie = new THREE.Mesh(new THREE.BufferGeometry(), material);
    cubie.userData.home = slot;
    byKey.set(slot.toArray().join(","), cubie);
    this.cubies.push(cubie);
    this.root.add(cubie);
  }

  private syncMirror(): void {
    for (const { slot, home, rotation: [a, b, c] } of piecePoses(this.cube.getState())) {
      const cubie = this.cubies.find((m) => (m.userData.home as THREE.Vector3).toArray().join() === slot.join());
      if (!cubie) continue;
      let shape = this.mirrorShapes.get(home.join());
      if (!shape) {
        const { size, center } = pieceBox(home);
        shape = new RoundedBoxGeometry(size[0] - 0.05, size[1] - 0.05, size[2] - 0.05, 3, 0.05)
          .translate(...center);
        this.mirrorShapes.set(home.join(), shape);
      }
      cubie.geometry = shape;
      cubie.quaternion.setFromRotationMatrix(
        new THREE.Matrix4().set(a[0], a[1], a[2], 0, b[0], b[1], b[2], 0, c[0], c[1], c[2], 0, 0, 0, 0, 1)
      );
    }
  }

  private clear(): void {
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();

    for (const mesh of [...this.cubies, ...this.stickers, ...this.extras]) {
      geometries.add(mesh.geometry);
      materials.add(mesh.material as THREE.Material);
      mesh.removeFromParent();
    }

    for (const label of this.labels) {
      label.removeFromParent();
      label.material.map?.dispose();
      label.material.dispose();
    }
    this.labels = [];

    this.mirrorShapes.forEach((g) => geometries.add(g));
    this.mirrorShapes.clear();
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
    this.cubies = [];
    this.stickers = [];
    this.extras = [];
  }

  /** Tô lại màu theo trạng thái logic. */
  public sync(): void {
    if (this.cube.kind === "mirror") {
      this.syncMirror();
      this.requestRender();
      return;
    }

    this.cube.getState().forEach((color, i) => {
      const material = this.stickers[i].material;
      material.color.set(FACE_COLORS[color]);
      const map = FACE_SYMBOLS[color] ? this.symbolTexture(FACE_SYMBOLS[color]) : null;
      if (material.map !== map) {
        material.map = map;
        material.needsUpdate = true;
      }
    });
    this.requestRender();
  }

  /** Hiện mũi tên cho một nước đi, null để ẩn. */
  public showHint(move: string | null): void {
    if (move === this.arrowMove) return;
    this.arrowMove = move;
    if (this.arrows) disposeArrows(this.arrows);
    if (this.cube instanceof PolyPuzzle) {
      if (move) {
        const { axis, angle, indices, big } = this.cube.polyTurn(move);
        const a = new THREE.Vector3(...axis);
        const reach = Math.max(...indices.flatMap((i) => this.cube instanceof PolyPuzzle
          ? this.cube.spec.stickers[i].polygon.map((p) => a.dot(new THREE.Vector3(...p))) : [0]));
        this.arrows = createPolyHint(a, angle, reach, big);
        this.root.add(this.arrows);
      } else this.arrows = null;
      this.requestRender();
      return;
    }
    const half: [number, number, number] = this.cube.kind === "mirror"
      ? [1.95, 2.1, 1.75]
      : (this.cube.dims.map((n) => n / 2) as [number, number, number]);
    this.arrows = move ? createHintArrows(move, this.cube.size, half) : null;
    if (this.arrows) this.root.add(this.arrows);
    this.requestRender();
  }

  private symbolTexture(symbol: string): THREE.Texture {
    let texture = this.symbolTextures.get(symbol);
    if (!texture) {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 128;
      const context = canvas.getContext("2d")!;
      context.fillStyle = "#fff";
      context.fillRect(0, 0, 128, 128);
      // Ký hiệu xám đậm, nhân với màu ô nên luôn tương phản.
      context.fillStyle = "#333";
      context.font = "68px sans-serif";
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.fillText(symbol, 64, 68);
      texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      this.symbolTextures.set(symbol, texture);
    }
    return texture;
  }

  /** Chạy hiệu ứng xoay lớp; trạng thái logic được cập nhật khi xong. */
  public animateMove(move: string, duration = 170): Promise<void> {
    if (this.cube instanceof PolyPuzzle) return this.animatePoly(this.cube, move, duration);
    const { axis, layer, quarterTurns } = this.cube.turnOf(move);
    const selected = this.cubies.filter(
      (c) => (c.userData.home as THREE.Vector3).getComponent(axis) === layer
    );

    this.showHint(null);
    selected.forEach((c) => this.pivot.add(c));
    this.isAnimating = true;

    const target = (Math.PI / 2) * quarterTurns;
    const start = performance.now();

    return new Promise((resolve) => {
      const tick = () => {
        const t = Math.min(1, (performance.now() - start) / duration);
        this.pivot.rotation[AXIS_NAMES[axis]] = target * (1 - (1 - t) ** 3);
        this.requestRender();

        if (t < 1) {
          requestAnimationFrame(tick);
          return;
        }

        selected.forEach((c) => this.root.add(c));
        this.pivot.rotation.set(0, 0, 0);
        this.cube.applyMove(move);
        this.isAnimating = false;
        this.sync();
        resolve();
      };

      requestAnimationFrame(tick);
    });
  }

  private animatePoly(cube: PolyPuzzle, move: string, duration: number): Promise<void> {
    const { axis, angle, indices } = cube.polyTurn(move);
    const direction = new THREE.Vector3(...axis);
    const selected = indices.map((i) => this.stickers[i]);
    const points = indices.flatMap((i) => cube.spec.stickers[i].polygon.map((p) => new THREE.Vector3(...p)));
    const chunk = this.polyBody(points, cube.spec.inset);

    this.showHint(null);
    this.pivot.add(chunk, ...selected);
    this.isAnimating = true;
    const start = performance.now();

    return new Promise((resolve) => {
      const tick = () => {
        const t = Math.min(1, (performance.now() - start) / duration);
        this.pivot.quaternion.setFromAxisAngle(direction, angle * (1 - (1 - t) ** 3));
        this.requestRender();

        if (t < 1) {
          requestAnimationFrame(tick);
          return;
        }

        selected.forEach((s) => this.root.add(s));
        chunk.removeFromParent();
        chunk.geometry.dispose();
        (chunk.material as THREE.Material).dispose();
        this.pivot.quaternion.identity();
        cube.applyMove(move);
        this.isAnimating = false;
        this.sync();
        resolve();
      };

      requestAnimationFrame(tick);
    });
  }

  private pickPoly(): StickerHit | null {
    const hit = this.raycaster.intersectObjects(this.stickers, false)[0];
    const index = hit?.object.userData.index as number | undefined;
    if (index === undefined || !(this.cube instanceof PolyPuzzle)) return null;
    const { center, normal } = this.cube.spec.stickers[index];
    return { position: new THREE.Vector3(...center), normal: new THREE.Vector3(...normal), index };
  }

  /** Điểm đỉnh (tâm xoay) của một nước: đầu xa nhất của nhóm ô dọc theo trục. */
  private polyVertex(cube: PolyPuzzle, move: string): THREE.Vector3 {
    const { axis, indices } = cube.polyTurn(move);
    const a = new THREE.Vector3(...axis);
    const reach = Math.max(
      ...indices.flatMap((i) => cube.spec.stickers[i].polygon.map((p) => a.dot(new THREE.Vector3(...p))))
    );
    return a.multiplyScalar(reach);
  }

  /**
   * Chọn nước xoay từ hướng vuốt. Điểm = độ khớp hướng vuốt với chuyển động của ô
   * + độ gần đỉnh xoay (người chơi thường cầm gần chỗ muốn xoay). Nếu hai phép
   * xoay khác nhau gần bằng điểm hoặc vuốt lệch quá, bỏ qua thay vì xoay nhầm.
   */
  public polySwipe(cube: PolyPuzzle, hit: StickerHit, swipe: THREE.Vector2): string | null {
    const project = (v: THREE.Vector3) => this.root.localToWorld(v.clone()).project(this.camera);
    const from = project(hit.position);
    const radius = Math.max(...cube.spec.body.map((p) => Math.hypot(...p))) * 2;
    const scored: Array<{ move: string; axis: string; score: number; alignment: number; size: number }> = [];

    for (const move of cube.getAvailableMoves()) {
      const { axis, angle, indices } = cube.polyTurn(move);
      if (!indices.includes(hit.index!)) continue;

      // Chuyển động tiếp tuyến của ô khi nhóm xoay theo nước này.
      const tangent = new THREE.Vector3(...axis).cross(hit.position).multiplyScalar(Math.sign(angle));
      const to = project(hit.position.clone().addScaledVector(tangent, 0.3));
      const screen = new THREE.Vector2((to.x - from.x) * this.camera.aspect, from.y - to.y);
      if (screen.lengthSq() < 1e-10) continue;
      const alignment = swipe.dot(screen.normalize());
      const proximity = 1 - Math.min(1, hit.position.distanceTo(this.polyVertex(cube, move)) / radius);

      scored.push({ move, axis: axis.join(), score: alignment + 0.5 * proximity, alignment, size: indices.length });
    }

    // Nước đỉnh và nước hai lớp cùng trục, cùng chiều: ưu tiên nhóm nhỏ hơn.
    const sameTurn = (a: typeof scored[number], b: typeof scored[number]) =>
      a.axis === b.axis && Math.sign(cube.polyTurn(a.move).angle) === Math.sign(cube.polyTurn(b.move).angle);
    scored.sort((a, b) => b.score - a.score);
    const best = scored[0];
    if (!best || best.alignment < 0.45) return null;

    const rival = scored.find((c) => !sameTurn(c, best));
    if (rival && best.score - rival.score < 0.1) return null;

    return scored.filter((c) => sameTurn(c, best)).sort((a, b) => a.size - b.size)[0].move;
  }

  public pick(clientX: number, clientY: number): StickerHit | null {
    const rect = this.element.getBoundingClientRect();
    const pointer = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );

    this.root.updateMatrixWorld(true);
    this.raycaster.setFromCamera(pointer, this.camera);
    if (this.cube instanceof PolyPuzzle) return this.pickPoly();

    const hit = this.raycaster.intersectObjects(this.cubies.filter((c) => c.visible), true)[0];
    if (!hit?.face) return null;

    const isSticker = hit.object.userData.normal !== undefined;
    const cubie = (isSticker ? hit.object.parent : hit.object) as THREE.Mesh;
    const normal: THREE.Vector3 = isSticker
      ? hit.object.userData.normal.clone()
      : hit.face.normal.clone().applyQuaternion(cubie.quaternion).round();

    if (normal.lengthSq() !== 1) return null;

    return { position: (cubie.userData.home as THREE.Vector3).clone(), normal };
  }

  /** Suy ra nước đi từ hướng vuốt trên một mặt của khối. */
  public moveFromSwipe(hit: StickerHit, dx: number, dy: number): string | null {
    const swipe = new THREE.Vector2(dx, dy).normalize();
    if (this.cube instanceof PolyPuzzle) return this.polySwipe(this.cube, hit, swipe);
    const origin = this.root.localToWorld(new THREE.Vector3()).project(this.camera);
    let best: THREE.Vector3 | null = null;
    let bestDot = 0;

    for (let axis = 0; axis < 3; axis++) {
      if (hit.normal.getComponent(axis) !== 0) continue;

      const direction = new THREE.Vector3().setComponent(axis, 1);
      const end = this.root.localToWorld(direction.clone()).project(this.camera);
      const screen = new THREE.Vector2(
        (end.x - origin.x) * this.camera.aspect,
        origin.y - end.y
      ).normalize();
      const dot = swipe.dot(screen);

      if (Math.abs(dot) > Math.abs(bestDot)) {
        bestDot = dot;
        best = direction;
      }
    }

    if (!best) return null;

    const rotation = hit.normal.clone().cross(best.multiplyScalar(Math.sign(bestDot)));
    const axis = [0, 1, 2].find((i) => Math.abs(rotation.getComponent(i)) > 0.5) as Axis;
    const coordinate = hit.position.getComponent(axis);

    return this.cube.nameFor(axis, coordinate, rotation.getComponent(axis));
  }

  public orbit(dx: number, dy: number): void {
    this.root.rotateOnWorldAxis(new THREE.Vector3(0, 1, 0), dx * 0.008);
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion);
    this.root.rotateOnWorldAxis(right, dy * 0.008);
    this.requestRender();
  }

  /** Tiết kiệm pin: tối đa 30 khung hình/giây và giảm độ nét. */
  public setPowerSave(enabled: boolean): void {
    this.powerSave = enabled;
    this.applyPixelRatio();
    this.resize();
  }

  private applyPixelRatio(): void {
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, this.powerSave ? 1.5 : 2));
  }

  public resetView(): void {
    this.root.quaternion.identity();
    this.setZoom(1);
  }

  public getZoom(): number {
    return this.zoom;
  }

  /** Đổi kích thước khối, luôn nằm trong giới hạn cho phép. */
  public setZoom(value: number): number {
    this.zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, value));
    this.applyScale();
    this.requestRender();
    return this.zoom;
  }

  private applyScale(): void {
    // Mọi kích thước NxN chiếm cùng một khoảng trên màn hình.
    const fit = this.cube?.kind === "mirror" ? 0.8 : 1;
    this.root.scale.setScalar((3 / Math.max(...(this.cube?.dims ?? [3]))) * fit * this.zoom);
  }

  private resize(): void {
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera.aspect = width / height;
    // Màn hình dọc: lùi camera để khối không bị cắt ngang.
    this.camera.position.setLength(14 / Math.min(1, this.camera.aspect * 1.05));
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
    this.requestRender();
  }

  /** Chỉ vẽ khi có thay đổi để tiết kiệm pin. */
  private requestRender(): void {
    if (this.frameRequested) return;
    this.frameRequested = true;

    const draw = (now: number) => {
      // Trừ hao 2ms vì thời điểm khung hình của màn hình dao động nhẹ.
      if (this.powerSave && now - this.lastRenderTime < 1000 / 30 - 2) {
        requestAnimationFrame(draw);
        return;
      }
      this.lastRenderTime = now;
      this.frameRequested = false;
      this.renderer.render(this.scene, this.camera);
    };

    requestAnimationFrame(draw);
  }
}
