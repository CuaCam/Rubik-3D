import * as THREE from "three";
import { PuzzleRegistry } from "./core/PuzzleRegistry";
import { Cube3x3 } from "./puzzles/cube3x3/Cube3x3";
import { BeginnerSolver } from "./solver/BeginnerSolver";

// ======================================================
// CONSTANTS
// ======================================================

const COLOR_HEX: Record<number, number> = {
  0: 0xffffff,
  1: 0xdc2626,
  2: 0x16a34a,
  3: 0xfacc15,
  4: 0xf97316,
  5: 0x2563eb,
  6: 0x181c24,
};

const FACE_NAMES = ["U", "R", "F", "D", "L", "B"];

const FACE_DESCRIPTIONS = [
  "U - Mặt trên",
  "R - Mặt phải",
  "F - Mặt trước",
  "D - Mặt dưới",
  "L - Mặt trái",
  "B - Mặt sau",
];

// ======================================================
// DOM
// ======================================================

const stageEl = document.getElementById("stage")!;

const guideTitleEl = document.getElementById("guide-title")!;
const guideDescEl = document.getElementById("guide-desc")!;
const movesBoxEl = document.getElementById("moves-box")!;

const btnHintEl = document.getElementById("btn-hint") as HTMLButtonElement;
const btnExecEl = document.getElementById("btn-exec") as HTMLButtonElement;

const btnScrambleEl = document.getElementById("btn-scramble")!;
const btnResetEl = document.getElementById("btn-reset")!;

const btnManualEl = document.getElementById("btn-manual")!;
const btnManualCloseEl = document.getElementById("btn-manual-close")!;
const btnLoadManualEl = document.getElementById("btn-load-manual")!;
const btnManualSolvedEl = document.getElementById("btn-manual-solved")!;

const manualPanelEl = document.getElementById("manual-panel")!;
const colorPaletteEl = document.getElementById("color-palette")!;
const facesGridEl = document.getElementById("faces-grid")!;
const manualStatusEl = document.getElementById("manual-status")!;

// ======================================================
// CUBE LOGIC AND SOLVER
// ======================================================

const cubeDefinition = PuzzleRegistry.get("cube-3x3");
const cubeLogic = cubeDefinition.create();
const solver = new BeginnerSolver();

let currentSuggestedMoves: string[] = [];

let isHintEnabled = false;
let isAnimating = false;

let solveRequestVersion = 0;

// ======================================================
// MANUAL INPUT STATE
// ======================================================

let manualState = Cube3x3.createSolvedState();

let selectedColor = 0;

function renderManualEditor(): void {
  colorPaletteEl.innerHTML = "";
  facesGridEl.innerHTML = "";

  // Color palette
  for (let color = 0; color < 6; color++) {
    const button = document.createElement("button");

    button.className =
      "palette-color" +
      (selectedColor === color ? " selected" : "");

    button.style.backgroundColor =
      `#${COLOR_HEX[color].toString(16).padStart(6, "0")}`;

    button.title = FACE_NAMES[color];

    button.addEventListener("click", () => {
      selectedColor = color;
      renderManualEditor();
    });

    colorPaletteEl.appendChild(button);
  }

  // Six faces
  for (let face = 0; face < 6; face++) {
    const faceBox = document.createElement("div");
    faceBox.className = "face-editor";

    const title = document.createElement("div");
    title.className = "face-title";
    title.textContent = FACE_DESCRIPTIONS[face];

    faceBox.appendChild(title);

    const cells = document.createElement("div");
    cells.className = "face-cells";

    for (let index = 0; index < 9; index++) {
      const globalIndex = face * 9 + index;

      const button = document.createElement("button");
      button.className = "sticker";

      const color = manualState[globalIndex];

      button.style.backgroundColor =
        `#${COLOR_HEX[color].toString(16).padStart(6, "0")}`;

      if (index === 4) {
        button.classList.add("center");
        button.title = "Ô trung tâm cố định";
      } else {
        button.title = `Ô ${index + 1}`;

        button.addEventListener("click", () => {
          manualState[globalIndex] = selectedColor;
          renderManualEditor();
        });
      }

      cells.appendChild(button);
    }

    faceBox.appendChild(cells);
    facesGridEl.appendChild(faceBox);
  }
}

function openManualEditor(): void {
  manualPanelEl.classList.add("visible");
  renderManualEditor();

  manualStatusEl.textContent =
    "Chọn màu, sau đó nhấn vào các ô để nhập trạng thái.";
}

function closeManualEditor(): void {
  manualPanelEl.classList.remove("visible");
}

// ======================================================
// THREE.JS SCENE
// ======================================================

const scene = new THREE.Scene();

const initialW = Math.max(1, stageEl.clientWidth);
const initialH = Math.max(220, stageEl.clientHeight);

const camera = new THREE.PerspectiveCamera(
  45,
  initialW / initialH,
  0.1,
  100
);

camera.position.set(4.8, 4.4, 5.4);
camera.lookAt(0, 0, 0);

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: "low-power",
});

renderer.setSize(initialW, initialH);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));

stageEl.appendChild(renderer.domElement);

scene.add(new THREE.AmbientLight(0xffffff, 1.4));

const dirLight = new THREE.DirectionalLight(0xffffff, 0.75);
dirLight.position.set(6, 10, 8);
scene.add(dirLight);

// ======================================================
// RENDER CONTROL
// ======================================================

let needsRender = true;
let lastRenderTime = 0;

const FRAME_INTERVAL = 1000 / 30;

function requestRender(): void {
  needsRender = true;
}

function resizeStage(): void {
  const w = Math.max(1, stageEl.clientWidth);
  const h = Math.max(220, stageEl.clientHeight);

  camera.aspect = w / h;
  camera.updateProjectionMatrix();

  renderer.setSize(w, h);

  needsRender = true;
}

// ======================================================
// CUBE VISUAL
// ======================================================

const rootGroup = new THREE.Group();
scene.add(rootGroup);

const worldUp = new THREE.Vector3(0, 1, 0);
const worldRight = new THREE.Vector3(1, 0, 0);

interface CubieEntry {
  mesh: THREE.Mesh;
  materials: THREE.MeshStandardMaterial[];
  gx: number;
  gy: number;
  gz: number;
}

const cubies: CubieEntry[] = [];

const cubieGeo = new THREE.BoxGeometry(0.95, 0.95, 0.95);

for (let gx = -1; gx <= 1; gx++) {
  for (let gy = -1; gy <= 1; gy++) {
    for (let gz = -1; gz <= 1; gz++) {
      const mats = Array.from(
        { length: 6 },
        () =>
          new THREE.MeshStandardMaterial({
            color: COLOR_HEX[6],
          })
      );

      const mesh = new THREE.Mesh(cubieGeo, mats);

      mesh.position.set(gx, gy, gz);
      mesh.userData = { gx, gy, gz };

      rootGroup.add(mesh);

      cubies.push({
        mesh,
        materials: mats,
        gx,
        gy,
        gz,
      });
    }
  }
}

// ======================================================
// SYNC VISUAL WITH LOGIC STATE
// ======================================================

function syncVisualFromState(): void {
  const s = cubeLogic.getState();

  for (const c of cubies) {
    c.mesh.position.set(c.gx, c.gy, c.gz);
    c.mesh.rotation.set(0, 0, 0);

    for (let i = 0; i < 6; i++) {
      c.materials[i].color.setHex(COLOR_HEX[6]);
    }

    // Right
    if (c.gx === 1) {
      const row = 1 - c.gy;
      const col = 1 - c.gz;

      c.materials[0].color.setHex(
        COLOR_HEX[s[9 + row * 3 + col]]
      );
    }

    // Left
    if (c.gx === -1) {
      const row = 1 - c.gy;
      const col = c.gz + 1;

      c.materials[1].color.setHex(
        COLOR_HEX[s[36 + row * 3 + col]]
      );
    }

    // Up
    if (c.gy === 1) {
      const row = c.gz + 1;
      const col = c.gx + 1;

      c.materials[2].color.setHex(
        COLOR_HEX[s[row * 3 + col]]
      );
    }

    // Down
    if (c.gy === -1) {
      const row = 1 - c.gz;
      const col = c.gx + 1;

      c.materials[3].color.setHex(
        COLOR_HEX[s[27 + row * 3 + col]]
      );
    }

    // Front
    if (c.gz === 1) {
      const row = 1 - c.gy;
      const col = c.gx + 1;

      c.materials[4].color.setHex(
        COLOR_HEX[s[18 + row * 3 + col]]
      );
    }

    // Back
    if (c.gz === -1) {
      const row = 1 - c.gy;
      const col = 1 - c.gx;

      c.materials[5].color.setHex(
        COLOR_HEX[s[45 + row * 3 + col]]
      );
    }
  }

  requestRender();
}

// ======================================================
// SOLVER UI
// ======================================================

function renderMoveQueue(): void {
  movesBoxEl.innerHTML = "";

  currentSuggestedMoves.forEach((move, index) => {
    const chip = document.createElement("span");

    chip.className =
      index === 0
        ? "move-chip next-move"
        : "move-chip";

    chip.textContent = move;

    movesBoxEl.appendChild(chip);
  });

  // Cập nhật số nước đi còn lại trong lời giải
  if (currentSuggestedMoves.length > 0) {
    guideDescEl.textContent =
      `Thực hiện từng nước đi theo thứ tự bên dưới.\n` +
      `Tổng số nước đi còn lại: ${currentSuggestedMoves.length}`;
  }

  btnExecEl.textContent =
    currentSuggestedMoves.length > 0
      ? `Nước tiếp theo (${currentSuggestedMoves[0]})`
      : "Đã xong";

  requestRender();
}

async function updateGuideUI(): Promise<void> {
  const requestVersion = ++solveRequestVersion;

  if (!isHintEnabled) {
    guideTitleEl.textContent = "Chế độ tự do";

    guideDescEl.textContent =
      "Vuốt trên khối để xoay tầng, kéo vùng trống để xoay 360°.";

    movesBoxEl.innerHTML = "";

    btnHintEl.textContent = "Bật gợi ý";
    btnExecEl.style.display = "none";

    currentSuggestedMoves = [];

    return;
  }

  btnHintEl.textContent = "Tắt gợi ý";
  btnExecEl.style.display = "inline-block";
  btnExecEl.textContent = "Đang tính...";

  btnExecEl.setAttribute("disabled", "true");

  currentSuggestedMoves = [];
  movesBoxEl.innerHTML = "";

  guideTitleEl.textContent = "Đang tìm lời giải...";
  guideDescEl.textContent =
    "Bộ giải đang xử lý trong nền. Giao diện vẫn có thể hoạt động.";

  try {
    const step = await solver.getNextStep(cubeLogic);

    // Bỏ qua kết quả cũ nếu trạng thái Rubik đã thay đổi.
    if (requestVersion !== solveRequestVersion) {
      return;
    }

    currentSuggestedMoves = [...step.moves];

    guideTitleEl.textContent = step.title;

    if (currentSuggestedMoves.length === 0) {
      guideDescEl.textContent =
        "Khối Rubik 3x3 đã được giải hoàn chỉnh.";

      btnExecEl.textContent = "Đã xong";
    } else {
      guideDescEl.textContent =
        `${step.description}\nTổng số nước đi: ${currentSuggestedMoves.length}`;

      renderMoveQueue();
    }
  } catch (error) {
    if (requestVersion !== solveRequestVersion) {
      return;
    }

    console.error("Solver error:", error);

    guideTitleEl.textContent = "Không thể giải Rubik";

    guideDescEl.textContent =
      error instanceof Error
        ? error.message
        : "Đã xảy ra lỗi không xác định.";

    currentSuggestedMoves = [];
    movesBoxEl.innerHTML = "";

    btnExecEl.textContent = "Không có lời giải";
  } finally {
    if (requestVersion === solveRequestVersion) {
      btnExecEl.removeAttribute("disabled");
    }
  }
}

// ======================================================
// MOVE ANIMATION
// ======================================================

const activePivot = new THREE.Group();
rootGroup.add(activePivot);

function animateMove(
  move: string,
  onDone?: () => void
): void {
  if (isAnimating) return;

  const base = move.replace("'", "").replace("2", "");

  const isPrime = move.includes("'");
  const turns = move.includes("2") ? 2 : 1;
  const dir = isPrime ? -1 : 1;

  let axis: "x" | "y" | "z" = "y";
  let layerVal = 1;
  let angleSign = 1;

  switch (base) {
    case "U":
      axis = "y";
      layerVal = 1;
      angleSign = -1;
      break;

    case "D":
      axis = "y";
      layerVal = -1;
      angleSign = 1;
      break;

    case "R":
      axis = "x";
      layerVal = 1;
      angleSign = -1;
      break;

    case "L":
      axis = "x";
      layerVal = -1;
      angleSign = 1;
      break;

    case "F":
      axis = "z";
      layerVal = 1;
      angleSign = -1;
      break;

    case "B":
      axis = "z";
      layerVal = -1;
      angleSign = 1;
      break;

    default:
      console.error("Nước đi không hợp lệ:", move);
      onDone?.();
      return;
  }

  const targetAngle =
    (Math.PI / 2) * turns * dir * angleSign;

  activePivot.rotation.set(0, 0, 0);

  const selected = cubies.filter((c) => {
    const coordinate =
      axis === "x"
        ? c.gx
        : axis === "y"
          ? c.gy
          : c.gz;

    return coordinate === layerVal;
  });

  for (const c of selected) {
    activePivot.add(c.mesh);
  }

  isAnimating = true;

  const duration = 150;
  const start = performance.now();

  function tick(now: number): void {
    const t = Math.min(1, (now - start) / duration);
    const ease = 1 - Math.pow(1 - t, 3);

    activePivot.rotation[axis] = targetAngle * ease;

    requestRender();

    if (t < 1) {
      requestAnimationFrame(tick);
      return;
    }

    for (const c of selected) {
      rootGroup.add(c.mesh);
    }

    activePivot.rotation.set(0, 0, 0);

    cubeLogic.applyMove(move);

    syncVisualFromState();

    isAnimating = false;

    onDone?.();
  }

  requestAnimationFrame(tick);
}

// ======================================================
// POINTER / SWIPE CONTROL
// ======================================================

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();

let dragStart: { x: number; y: number } | null = null;

let hitInfo: {
  gx: number;
  gy: number;
  gz: number;
  localNormal: THREE.Vector3;
} | null = null;

let isOrbiting = false;

function setPointerNDC(clientX: number, clientY: number): void {
  const rect = renderer.domElement.getBoundingClientRect();

  pointer.x =
    ((clientX - rect.left) / rect.width) * 2 - 1;

  pointer.y =
    -((clientY - rect.top) / rect.height) * 2 + 1;
}

function resolveMoveFromSwipe(
  cubie: { gx: number; gy: number; gz: number },
  localNormal: THREE.Vector3,
  dx: number,
  dy: number
): string | null {
  rootGroup.updateMatrixWorld();

  const candidates: THREE.Vector3[] = [];

  if (Math.abs(localNormal.x) < 0.5) {
    candidates.push(new THREE.Vector3(1, 0, 0));
  }

  if (Math.abs(localNormal.y) < 0.5) {
    candidates.push(new THREE.Vector3(0, 1, 0));
  }

  if (Math.abs(localNormal.z) < 0.5) {
    candidates.push(new THREE.Vector3(0, 0, 1));
  }

  const swipe2D = new THREE.Vector2(dx, dy).normalize();

  let bestAxis = candidates[0];
  let bestSign = 1;
  let bestDot = -1;

  const originWorld = new THREE.Vector3(0, 0, 0)
    .applyMatrix4(rootGroup.matrixWorld);

  const originScreen = originWorld.clone().project(camera);

  for (const axisVec of candidates) {
    const endWorld = axisVec.clone()
      .applyMatrix4(rootGroup.matrixWorld);

    const endScreen = endWorld.project(camera);

    const dir2D = new THREE.Vector2(
      endScreen.x - originScreen.x,
      -(endScreen.y - originScreen.y)
    );

    if (dir2D.lengthSq() < 1e-6) continue;

    dir2D.normalize();

    const dot = swipe2D.dot(dir2D);

    if (Math.abs(dot) > bestDot) {
      bestDot = Math.abs(dot);
      bestAxis = axisVec;
      bestSign = dot >= 0 ? 1 : -1;
    }
  }

  const swipe3D = bestAxis.clone().multiplyScalar(bestSign);

  const rotAxis = new THREE.Vector3()
    .crossVectors(localNormal, swipe3D);

  if (Math.abs(rotAxis.x) > 0.5) {
    if (cubie.gx === 0) return null;

    const cw = rotAxis.x < 0;

    if (cubie.gx === 1) {
      return cw ? "R" : "R'";
    }

    return cw ? "L'" : "L";
  }

  if (Math.abs(rotAxis.y) > 0.5) {
    if (cubie.gy === 0) return null;

    const cw = rotAxis.y < 0;

    if (cubie.gy === 1) {
      return cw ? "U" : "U'";
    }

    return cw ? "D'" : "D";
  }

  if (Math.abs(rotAxis.z) > 0.5) {
    if (cubie.gz === 0) return null;

    const cw = rotAxis.z < 0;

    if (cubie.gz === 1) {
      return cw ? "F" : "F'";
    }

    return cw ? "B'" : "B";
  }

  return null;
}

renderer.domElement.addEventListener("pointerdown", (e) => {
  if (isAnimating) return;

  dragStart = {
    x: e.clientX,
    y: e.clientY,
  };

  setPointerNDC(e.clientX, e.clientY);

  raycaster.setFromCamera(pointer, camera);

  const hits = raycaster.intersectObjects(
    cubies.map((c) => c.mesh),
    false
  );

  if (hits.length > 0 && hits[0].face) {
    const ud = hits[0].object.userData as {
      gx: number;
      gy: number;
      gz: number;
    };

    hitInfo = {
      gx: ud.gx,
      gy: ud.gy,
      gz: ud.gz,
      localNormal: hits[0].face.normal.clone().round(),
    };

    isOrbiting = false;
  } else {
    hitInfo = null;
    isOrbiting = true;
  }
});

renderer.domElement.addEventListener("pointermove", (e) => {
  if (!dragStart || isAnimating) return;

  const dx = e.clientX - dragStart.x;
  const dy = e.clientY - dragStart.y;

  if (isOrbiting) {
    rootGroup.rotateOnWorldAxis(worldUp, dx * 0.008);
    rootGroup.rotateOnWorldAxis(worldRight, dy * 0.008);

    dragStart = {
      x: e.clientX,
      y: e.clientY,
    };

    requestRender();
    return;
  }

  if (hitInfo && Math.hypot(dx, dy) > 18) {
    const move = resolveMoveFromSwipe(
      hitInfo,
      hitInfo.localNormal,
      dx,
      dy
    );

    dragStart = null;
    hitInfo = null;

    if (move) {
      animateMove(move, () => {
        if (isHintEnabled) {
          updateGuideUI();
        }
      });
    }
  }
});

window.addEventListener("pointerup", () => {
  dragStart = null;
  hitInfo = null;
  isOrbiting = false;
});

// ======================================================
// SCRAMBLE
// ======================================================

btnScrambleEl.addEventListener("click", () => {
  if (isAnimating) return;

  cubeLogic.scramble(20);

  syncVisualFromState();

  if (isHintEnabled) {
    updateGuideUI();
  }
});

// ======================================================
// RESET
// ======================================================

btnResetEl.addEventListener("click", () => {
  if (isAnimating) return;

  rootGroup.rotation.set(0, 0, 0);
  rootGroup.quaternion.identity();

  cubeLogic.reset();

  syncVisualFromState();

  if (isHintEnabled) {
    updateGuideUI();
  }
});

// ======================================================
// MANUAL INPUT EVENTS
// ======================================================

btnManualEl.addEventListener("click", () => {
  openManualEditor();
});

// Đưa bảng nhập màu về trạng thái Rubik đã giải
btnManualSolvedEl.addEventListener("click", () => {
  manualState = Cube3x3.createSolvedState();

  selectedColor = 0;

  renderManualEditor();

  manualStatusEl.textContent =
    "Đã đưa sáu mặt về trạng thái Rubik đã giải. Nhấn Áp dụng trạng thái để cập nhật khối 3D.";
});

btnManualCloseEl.addEventListener("click", () => {
  closeManualEditor();
});

const manualCloseXEl = document.getElementById("manual-close-x")!;

manualCloseXEl.addEventListener("click", () => {
  closeManualEditor();
});

// Nhấn ra ngoài popup để đóng
manualPanelEl.addEventListener("click", (event) => {
  if (event.target === manualPanelEl) {
    closeManualEditor();
  }
});

// Nhấn ESC để đóng
window.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    closeManualEditor();
  }
});

btnLoadManualEl.addEventListener("click", () => {
  if (isAnimating) return;

  const validationError = Cube3x3.validateState(manualState);

  if (validationError) {
    manualStatusEl.textContent = validationError;
    return;
  }

  cubeLogic.setState([...manualState]);

  // Hủy mọi kết quả solver cũ đang chờ.
  solveRequestVersion++;
  currentSuggestedMoves = [];

  syncVisualFromState();

  manualStatusEl.textContent =
    "Đã nạp trạng thái vào khối 3D.";

  closeManualEditor();

  if (isHintEnabled) {
    updateGuideUI();
  } else {
    guideTitleEl.textContent = "Đã nạp Rubik";
    guideDescEl.textContent =
      "Trạng thái mới đã được nạp. Nhấn Bật gợi ý để tìm lời giải.";
  }
});

// ======================================================
// HINT BUTTON
// ======================================================

btnHintEl.addEventListener("click", () => {
  isHintEnabled = !isHintEnabled;

  updateGuideUI();
});

// ======================================================
// EXECUTE ONE MOVE
// ======================================================

btnExecEl.addEventListener("click", () => {
  if (!isHintEnabled) return;
  if (isAnimating) return;
  if (currentSuggestedMoves.length === 0) return;

  const nextMove = currentSuggestedMoves[0];

  btnExecEl.setAttribute("disabled", "true");

  animateMove(nextMove, () => {
    currentSuggestedMoves.shift();

    if (currentSuggestedMoves.length === 0) {
      btnExecEl.removeAttribute("disabled");

      guideTitleEl.textContent = "Đã giải hoàn chỉnh";
      guideDescEl.textContent =
        "Bạn đã thực hiện xong toàn bộ các nước đi.";

      movesBoxEl.innerHTML = "";
      btnExecEl.textContent = "Đã xong";

      return;
    }

    renderMoveQueue();

    btnExecEl.removeAttribute("disabled");
  });
});

// ======================================================
// WINDOW EVENTS
// ======================================================

window.addEventListener("resize", resizeStage);

// ======================================================
// INITIALIZATION
// ======================================================

syncVisualFromState();
renderManualEditor();
resizeStage();

guideTitleEl.textContent = "Chế độ tự do";
guideDescEl.textContent =
  "Vuốt trên khối để xoay tầng, kéo vùng trống để xoay 360°.";

// ======================================================
// RENDER LOOP
// ======================================================

function loop(now: number): void {
  if (
    needsRender &&
    now - lastRenderTime >= FRAME_INTERVAL
  ) {
    renderer.render(scene, camera);

    lastRenderTime = now;
    needsRender = false;
  }

  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
