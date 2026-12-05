import "./style.css";
import { History, invertMove, type HistoryEntry } from "./core/History";
import { PuzzleRegistry, type PuzzleDefinition } from "./core/PuzzleRegistry";
import type { CubeNxN } from "./puzzles/cube/CubeNxN";
import type { Cube3x3 } from "./puzzles/cube3x3/Cube3x3";
import { BeginnerSolver } from "./solver/BeginnerSolver";
import { createManualEditor } from "./ui/manualEditor";
import { CubeView } from "./view/CubeView";
import { attachGestures } from "./view/gestures";

const byId = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as T;

const btnUndo = byId<HTMLButtonElement>("btn-undo");
const btnRedo = byId<HTMLButtonElement>("btn-redo");
const btnHint = byId<HTMLButtonElement>("btn-hint");
const btnNext = byId<HTMLButtonElement>("btn-next");
const btnManual = byId<HTMLButtonElement>("btn-manual");

/** Mỗi loại khối giữ trạng thái và lịch sử riêng. */
interface Session {
  definition: PuzzleDefinition;
  cube: CubeNxN;
  history: History;
}

const sessions = new Map<string, Session>();
let session: Session;

const view = new CubeView(byId("stage"));
const solver = new BeginnerSolver();

let hintEnabled = false;
let suggested: string[] = [];
let solveVersion = 0;

// ---------- Giao diện ----------

function refreshControls(): void {
  btnUndo.disabled = view.isAnimating || !session.history.canUndo;
  btnRedo.disabled = view.isAnimating || !session.history.canRedo;
  btnHint.disabled = btnManual.disabled = !session.definition.hasSolver;
  btnHint.setAttribute("aria-pressed", String(hintEnabled));
  btnNext.hidden = !hintEnabled || suggested.length === 0;
  btnNext.textContent = suggested.length ? `Nước tiếp theo: ${suggested[0]}` : "";
  btnNext.disabled = view.isAnimating;

  byId("moves").replaceChildren(
    ...suggested.map((move) => {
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
    session.definition.hasSolver
      ? "Vuốt trên khối để xoay lớp, kéo vùng trống để xoay cả khối, chụm hai ngón để đổi kích thước."
      : "Vuốt để xoay lớp, chụm hai ngón để đổi kích thước. Gợi ý hiện chỉ có cho 3×3."
  );
}

/** Gọi mỗi khi trạng thái khối đổi ngoài chuỗi gợi ý. */
async function updateGuide(): Promise<void> {
  const version = ++solveVersion;
  suggested = [];

  if (!hintEnabled) {
    showFreeMessage();
    refreshControls();
    return;
  }

  setMessage("Đang tìm lời giải…", "Lần đầu có thể mất vài giây.");
  refreshControls();

  try {
    const step = await solver.getNextStep(session.cube as Cube3x3);
    if (version !== solveVersion) return;
    suggested = [...step.moves];
    setMessage(
      step.title,
      suggested.length ? `Còn ${suggested.length} nước.` : step.description
    );
  } catch (error) {
    if (version !== solveVersion) return;
    setMessage(
      "Không thể giải",
      error instanceof Error ? error.message : "Đã xảy ra lỗi không xác định."
    );
  }

  refreshControls();
}

// ---------- Thao tác trên khối ----------

async function turn(move: string): Promise<void> {
  const done = view.animateMove(move);
  refreshControls();
  await done;
}

async function userMove(move: string): Promise<void> {
  if (view.isAnimating) return;
  const following = hintEnabled && suggested[0] === move;
  if (!following) solveVersion++;
  session.history.push({ kind: "move", move });
  await turn(move);

  if (following) {
    suggested.shift();
    setMessage(
      suggested.length ? "Lời giải Rubik" : "Đã giải xong",
      suggested.length ? `Còn ${suggested.length} nước.` : "Bạn đã đi hết lời giải."
    );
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
  if (view.isAnimating) return;
  const entry: HistoryEntry | null = session.history[direction]();
  if (!entry) return;
  solveVersion++;
  suggested = [];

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
  if (!session.definition.hasSolver) hintEnabled = false;
  view.setCube(session.cube);

  for (const tab of byId("puzzle-tabs").querySelectorAll("button")) {
    tab.setAttribute("aria-pressed", String(tab.dataset.id === id));
  }

  void updateGuide();
}

// ---------- Sự kiện ----------

byId("puzzle-tabs").replaceChildren(
  ...PuzzleRegistry.getAll().map((definition) => {
    const tab = document.createElement("button");
    tab.type = "button";
    tab.dataset.id = definition.id;
    tab.textContent = definition.name;
    tab.title = definition.description;
    tab.onclick = () => selectPuzzle(definition.id);
    return tab;
  })
);

let zoomTimer = 0;

function showZoom(zoom: number): void {
  const badge = byId("zoom-badge");
  badge.textContent = `${Math.round(zoom * 100)}%`;
  badge.classList.add("visible");
  clearTimeout(zoomTimer);
  zoomTimer = window.setTimeout(() => badge.classList.remove("visible"), 900);
}

attachGestures(view, (move) => void userMove(move), showZoom);

const manualEditor = createManualEditor((state) =>
  replaceState(() => session.cube.setState(state))
);

btnUndo.onclick = () => void travel("undo");
btnRedo.onclick = () => void travel("redo");
byId("btn-scramble").onclick = () =>
  replaceState(() => session.cube.scramble(session.definition.scrambleLength));
byId("btn-reset").onclick = () => {
  if (view.isAnimating) return;
  view.resetView();
  replaceState(() => session.cube.reset());
};
btnManual.onclick = () => manualEditor.open(session.cube.getState());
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
