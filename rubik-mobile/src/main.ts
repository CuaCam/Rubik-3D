import "./style.css";
import { SoundEffects } from "./audio/SoundEffects";
import { browserStorage, Settings } from "./core/Settings";
import { History, invertMove, type HistoryEntry } from "./core/History";
import { PuzzleRegistry, type PuzzleDefinition } from "./core/PuzzleRegistry";
import type { CubeNxN } from "./puzzles/cube/CubeNxN";
import { SolverClient } from "./solver/SolverClient";
import { createManualEditor } from "./ui/manualEditor";
import { createPuzzlePicker } from "./ui/puzzlePicker";
import { createSettingsDialog } from "./ui/settingsDialog";
import { CubeView } from "./view/CubeView";
import { attachGestures } from "./view/gestures";

const byId = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as T;

const btnUndo = byId<HTMLButtonElement>("btn-undo");
const btnRedo = byId<HTMLButtonElement>("btn-redo");
const btnHint = byId<HTMLButtonElement>("btn-hint");
const btnNext = byId<HTMLButtonElement>("btn-next");
const btnManual = byId<HTMLButtonElement>("btn-manual");
const btnAuto = byId<HTMLButtonElement>("btn-auto");

/** Mỗi loại khối giữ trạng thái và lịch sử riêng. */
interface Session {
  definition: PuzzleDefinition;
  cube: CubeNxN;
  history: History;
}

const sessions = new Map<string, Session>();
let session: Session;

const view = new CubeView(byId("stage"));
const solver = new SolverClient();
const settings = new Settings(browserStorage());
const sounds = new SoundEffects(settings.get("sound"));

let hintEnabled = false;
let suggested: string[] = [];
let solveVersion = 0;
let autoPlaying = false;
/** Số nước gợi ý hiển thị cùng lúc (lời giải 4x4, 5x5 rất dài). */
const VISIBLE_MOVES = 30;

// ---------- Giao diện ----------

function refreshControls(): void {
  const busy = view.isAnimating || autoPlaying;
  btnUndo.disabled = busy || !session.history.canUndo;
  btnRedo.disabled = busy || !session.history.canRedo;
  for (const id of ["btn-scramble", "btn-reset", "btn-manual", "btn-hint"]) {
    byId<HTMLButtonElement>(id).disabled = autoPlaying;
  }
  btnHint.setAttribute("aria-pressed", String(hintEnabled));
  byId("solve-actions").hidden = !hintEnabled || suggested.length === 0;
  btnAuto.textContent = autoPlaying ? "Dừng" : "Tự giải";
  btnNext.textContent = suggested.length ? `Nước tiếp theo: ${suggested[0]}` : "";
  btnNext.disabled = view.isAnimating || autoPlaying;

  byId("moves").replaceChildren(
    ...suggested.slice(0, VISIBLE_MOVES).map((move) => {
      const chip = document.createElement("li");
      chip.textContent = move;
      return chip;
    })
  );
}

function setMessage(title: string, text: string): void {
  byId("status-title").textContent = title;
  byId("status-text").textContent = text;
}

function showFreeMessage(): void {
  setMessage(
    session.cube.isSolved() ? "Đã giải xong" : "Chế độ tự do",
    "Vuốt trên khối để xoay lớp, kéo vùng trống để xoay cả khối, chụm hai ngón để đổi kích thước."
  );
}

function showRemaining(): void {
  setMessage(
    suggested.length ? "Lời giải" : "Đã giải xong",
    suggested.length ? `Còn ${suggested.length} nước.` : "Bạn đã đi hết lời giải."
  );
}

/** Gọi mỗi khi trạng thái khối đổi ngoài chuỗi gợi ý. */
async function updateGuide(): Promise<void> {
  const version = ++solveVersion;
  suggested = [];
  autoPlaying = false;

  if (!hintEnabled) {
    showFreeMessage();
    refreshControls();
    return;
  }

  setMessage("Đang tìm lời giải…", "Lần đầu có thể mất vài giây.");
  refreshControls();

  try {
    const moves = await solver.solve(session.cube.size, session.cube.getState());
    if (version !== solveVersion) return;
    suggested = moves;
    showRemaining();
    if (!moves.length) setMessage("Đã giải xong", "Khối đã ở trạng thái hoàn chỉnh.");
  } catch (error) {
    if (version !== solveVersion) return;
    setMessage(
      "Không thể giải",
      error instanceof Error ? error.message : "Đã xảy ra lỗi không xác định."
    );
  }

  refreshControls();
}

/** Tự đi lần lượt các nước của lời giải cho tới khi xong hoặc bị dừng. */
async function autoPlay(): Promise<void> {
  autoPlaying = true;
  refreshControls();

  while (autoPlaying && suggested.length) {
    if (view.isAnimating) break;
    await userMove(suggested[0], suggested.length > 60 ? 70 : 170);
  }

  autoPlaying = false;
  refreshControls();
}

async function startAutoSolve(): Promise<void> {
  if (autoPlaying) {
    autoPlaying = false;
    refreshControls();
    return;
  }
  if (view.isAnimating) return;

  if (!hintEnabled || !suggested.length) {
    hintEnabled = true;
    const pending = updateGuide();
    const version = solveVersion;
    await pending;
    if (version !== solveVersion) return;
  }

  await autoPlay();
}

// ---------- Thao tác trên khối ----------

async function turn(move: string, duration?: number): Promise<void> {
  const done = view.animateMove(move, duration);
  sounds.turn();
  refreshControls();
  await done;
  if (session.cube.isSolved()) sounds.solved();
}

async function userMove(move: string, duration?: number): Promise<void> {
  if (view.isAnimating) return;
  const following = hintEnabled && suggested[0] === move;
  if (!following) solveVersion++;
  session.history.push({ kind: "move", move });
  await turn(move, duration);

  if (following) {
    suggested.shift();
    showRemaining();
    refreshControls();
  } else {
    await updateGuide();
  }
}

/** Thay cả trạng thái và ghi vào lịch sử để hoàn tác được. */
function replaceState(change: () => void): void {
  if (view.isAnimating) return;
  const before = session.cube.getState();
  change();
  const after = session.cube.getState();
  if (before.join() !== after.join()) {
    session.history.push({ kind: "state", before, after });
  }
  view.sync();
  void updateGuide();
}

async function travel(direction: "undo" | "redo"): Promise<void> {
  if (view.isAnimating || autoPlaying) return;
  const entry: HistoryEntry | null = session.history[direction]();
  if (!entry) return;
  solveVersion++;
  suggested = [];
  autoPlaying = false;

  if (entry.kind === "move") {
    await turn(direction === "undo" ? invertMove(entry.move) : entry.move);
  } else {
    session.cube.setState(direction === "undo" ? entry.before : entry.after);
    view.sync();
  }

  await updateGuide();
}

function selectPuzzle(id: string): void {
  if (view.isAnimating) return;

  let next = sessions.get(id);
  if (!next) {
    const definition = PuzzleRegistry.get(id);
    next = { definition, cube: definition.create(), history: new History() };
    sessions.set(id, next);
  }

  session = next;
  view.setCube(session.cube);
  byId("btn-picker").textContent = session.definition.name;

  void updateGuide();
}

// ---------- Sự kiện ----------

let badgeTimer = 0;

function showBadge(text: string): void {
  const badge = byId("zoom-badge");
  badge.textContent = text;
  badge.classList.add("visible");
  clearTimeout(badgeTimer);
  badgeTimer = window.setTimeout(() => badge.classList.remove("visible"), 900);
}

attachGestures(view, (move) => void userMove(move), (zoom) =>
  showBadge(`${Math.round(zoom * 100)}%`)
);

// ---------- Cài đặt ----------

view.setPowerSave(settings.get("powerSave"));
settings.onChange((key, value) => {
  if (key === "powerSave") view.setPowerSave(value);
  if (key === "sound") {
    sounds.enabled = value;
    sounds.turn();
  }
});

const settingsDialog = createSettingsDialog(settings);
byId("btn-settings").onclick = () => {
  autoPlaying = false;
  refreshControls();
  settingsDialog.open();
};

const manualEditor = createManualEditor((state, solveAfter) => {
  if (solveAfter) hintEnabled = false;
  replaceState(() => session.cube.setState(state));
  if (solveAfter) void startAutoSolve();
});

btnUndo.onclick = () => void travel("undo");
btnRedo.onclick = () => void travel("redo");
byId("btn-scramble").onclick = () => {
  if (view.isAnimating) return;
  sounds.scramble();
  replaceState(() => session.cube.scramble(session.definition.scrambleLength));
};
byId("btn-reset").onclick = () => {
  if (view.isAnimating) return;
  view.resetView();
  replaceState(() => session.cube.reset());
};
btnManual.onclick = () => {
  if (view.isAnimating) return;
  autoPlaying = false;
  manualEditor.open(session.cube.size, session.cube.getState());
};
btnAuto.onclick = () => void startAutoSolve();
const picker = createPuzzlePicker((id) => selectPuzzle(id));
byId("btn-picker").onclick = () => {
  autoPlaying = false;
  refreshControls();
  picker.open(session.definition.id);
};
btnHint.onclick = () => {
  if (view.isAnimating) return;
  hintEnabled = !hintEnabled;
  void updateGuide();
};
btnNext.onclick = () => {
  if (suggested.length) void userMove(suggested[0]);
};

window.addEventListener("keydown", (e) => {
  if (!(e.ctrlKey || e.metaKey) || document.querySelector("dialog[open]")) return;
  const key = e.key.toLowerCase();
  if (key !== "z" && key !== "y") return;
  e.preventDefault();
  void travel(key === "y" || e.shiftKey ? "redo" : "undo");
});

selectPuzzle("cube-3x3");
