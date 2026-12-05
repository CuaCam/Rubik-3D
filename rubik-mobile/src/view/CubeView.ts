import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { FACE_AXES, moveName, parseMove, type Axis, type CubeNxN } from "../puzzles/cube/CubeNxN";
import { FACE_COLORS, FACE_SYMBOLS } from "./colors";
import { createHintArrows, disposeArrows } from "./hintArrows";
import { pieceBox, piecePoses } from "../puzzles/mirror/MirrorCube";

export const MIN_ZOOM = 0.6;
export const MAX_ZOOM = 1.5;

const AXIS_NAMES = ["x", "y", "z"] as const;

export interface StickerHit {
  position: THREE.Vector3;
  normal: THREE.Vector3;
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

    const size = cube.size;
    const h = (size - 1) / 2;
    const body = new RoundedBoxGeometry(0.98, 0.98, 0.98, 3, 0.1);
    const bodyMaterial = new THREE.MeshStandardMaterial({ color: 0x10131a, roughness: 0.55 });
    const plate = new RoundedBoxGeometry(0.82, 0.82, 0.04, 3, 0.019);
    const byKey = new Map<string, THREE.Mesh>();

    for (let x = -h; x <= h; x++) {
      for (let y = -h; y <= h; y++) {
        for (let z = -h; z <= h; z++) {
          if (cube.kind === "floppy" ? y !== 0 : Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) < h) continue;
          if (cube.kind === "mirror") {
            this.addMirrorCubie(new THREE.Vector3(x, y, z), byKey);
            continue;
          }
          const cubie = new THREE.Mesh(body, bodyMaterial);
          cubie.position.set(x, y, z);
          cubie.userData.home = new THREE.Vector3(x, y, z);
          byKey.set(`${x},${y},${z}`, cubie);
          this.cubies.push(cubie);
          this.root.add(cubie);
        }
      }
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

    for (const mesh of [...this.cubies, ...this.stickers]) {
      geometries.add(mesh.geometry);
      materials.add(mesh.material as THREE.Material);
      mesh.removeFromParent();
    }

    this.mirrorShapes.forEach((g) => geometries.add(g));
    this.mirrorShapes.clear();
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
    this.cubies = [];
    this.stickers = [];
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
    const half: Partial<Record<string, [number, number, number]>> = {
      floppy: [1.5, 0.5, 1.5],
      mirror: [1.95, 2.1, 1.75],
    };
    this.arrows = move ? createHintArrows(move, this.cube.size, half[this.cube.kind]) : null;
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
    const { axis, layer, quarterTurns } = parseMove(move, this.cube.size);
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

  public pick(clientX: number, clientY: number): StickerHit | null {
    const rect = this.element.getBoundingClientRect();
    const pointer = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );

    this.root.updateMatrixWorld(true);
    this.raycaster.setFromCamera(pointer, this.camera);

    const hit = this.raycaster.intersectObjects(this.cubies, true)[0];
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

    const move = moveName(this.cube.size, axis, coordinate, rotation.getComponent(axis));
    if (this.cube.kind !== "floppy") return move;

    // Floppy chỉ xoay nửa vòng bốn lớp bên.
    return /^[RLFB]/.test(move) ? `${move[0]}2` : null;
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
    this.root.scale.setScalar((3 / (this.cube?.size ?? 3)) * fit * this.zoom);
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
