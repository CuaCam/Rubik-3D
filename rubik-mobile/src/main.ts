import "./style.css";
import { SoundEffects } from "./audio/SoundEffects";
import { browserStorage, Settings } from "./core/Settings";
import { History, invertMove, type HistoryEntry } from "./core/History";
import { PuzzleRegistry, type PuzzleDefinition } from "./core/PuzzleRegistry";
import { PolyPuzzle } from "./puzzles/poly/PolyPuzzle";
import type { CubeNxN } from "./puzzles/cube/CubeNxN";
import { SolverClient } from "./solver/SolverClient";
import { pathFromHistory } from "./solver/historyPath";
import { createMovePad } from "./ui/movePad";
import { createManualEditor } from "./ui/manualEditor";
import { createPuzzlePicker } from "./ui/puzzlePicker";
import { createSettingsDialog } from "./ui/settingsDialog";
import { CubeView } from "./view/CubeView";
import { usePalette } from "./view/colors";
import { setLanguage, localizePage, t, translateMessage } from "./i18n/i18n";
import { lessonMoves, lessonsFor, lessonState, type Lesson } from "./learn/lessons";
import { advance, recover } from "./learn/progress";
import { createLearnDialog } from "./ui/learnDialog";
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
/** Bài đang học; khi đó `suggested` là phần công thức còn lại. */
let lesson: Lesson | null = null;
let offTrack = false;
let suggested: string[] = [];
let solveVersion = 0;
let autoPlaying = false;
/** Số nước gợi ý hiển thị cùng lúc (lời giải 4x4, 5x5 rất dài). */
const VISIBLE_MOVES = 30;

// ---------- Giao diện ----------

const movePad = createMovePad(byId("move-pad"), (move) => void userMove(move));

function refreshControls(): void {
  const busy = view.isAnimating || autoPlaying;
  btnUndo.disabled = busy || !session.history.canUndo;
  btnRedo.disabled = busy || !session.history.canRedo;
  for (const id of ["btn-scramble", "btn-reset", "btn-manual", "btn-hint"]) {
    byId<HTMLButtonElement>(id).disabled = autoPlaying;
  }
  // Mirror cube không phân biệt mảnh bằng màu nên không nhập màu được.
  if (session.cube.kind === "mirror" || session.cube.kind === "void" || session.cube.kind === "poly") byId<HTMLButtonElement>("btn-manual").disabled = true;
  byId<HTMLButtonElement>("btn-learn").disabled = lessonsFor(session.cube.size, session.cube.kind).length === 0;
  btnHint.setAttribute("aria-pressed", String(hintEnabled));
  byId("solve-actions").hidden = !(hintEnabled || lesson) || suggested.length === 0;
  btnAuto.textContent = t(autoPlaying ? "Dừng" : lesson ? "Làm mẫu" : "Tự giải");
  btnNext.textContent = suggested.length ? t("Nước tiếp theo: {move}", { move: suggested[0] }) : "";
  view.showHint(
    settings.get("arrows") && !view.isAnimating && !autoPlaying ? suggested[0] ?? null : null
  );
  btnNext.disabled = view.isAnimating || autoPlaying;
  movePad.update(view.isAnimating || autoPlaying, suggested[0] ?? null);

  byId("moves").replaceChildren(
    ...suggested.slice(0, VISIBLE_MOVES).map((move) => {
      const chip = document.createElement("li");
      chip.textContent = move;
      return chip;
    })
  );
}

/** Giữ lại thông điệp để vẽ lại được khi đổi ngôn ngữ. */
let message: () => [string, string] = () => ["", ""];

function setMessage(next: () => [string, string]): void {
  message = next;
  renderMessage();
}

function renderMessage(): void {
  const [title, text] = message();
  byId("status-title").textContent = title;
  byId("status-text").textContent = text;
}

function showFreeMessage(): void {
  const solved = session.cube.isSolved();
  setMessage(() => [
    t(solved ? "Đã giải xong" : "Chế độ tự do"),
    t("Vuốt trên khối để xoay lớp, kéo vùng trống để xoay cả khối, chụm hai ngón để đổi kích thước."),
  ]);
}

function showRemaining(): void {
  const count = suggested.length;
  const current = lesson;
  const wrong = offTrack;

  if (current) {
    setMessage(() => [
      count ? t(current.title) : t("Hoàn thành bài học"),
      !count
        ? t("Mở mục Học để chọn bài tiếp theo.")
        : wrong
          ? t("Chưa đúng. Làm theo mũi tên để quay lại.")
          : `${t(current.text)} ${t("Còn {n} nước.", { n: count })}`,
    ]);
    return;
  }

  setMessage(() => [
    t(count ? "Lời giải" : "Đã giải xong"),
    count ? t("Còn {n} nước.", { n: count }) : t("Bạn đã đi hết lời giải."),
  ]);
}

/** Chọn lời giải ngắn hơn giữa đi ngược lịch sử và bộ giải. */
async function findSolution(): Promise<string[]> {
  const { cube, history, definition } = session;
  const probe = definition.create();
  probe.setState(cube.getState());
  const back = pathFromHistory(history.entries, probe);
  if (back && back.length <= 5) return back;

  try {
    const solved = await solver.solve(cube.size, cube.getState(), cube.kind, cube.dims, cube instanceof PolyPuzzle ? cube.variant : undefined);
    return back && back.length < solved.length ? back : solved;
  } catch (error) {
    if (back) return back;
    throw error;
  }
}

/** Gọi mỗi khi trạng thái khối đổi ngoài chuỗi gợi ý. */
async function updateGuide(): Promise<void> {
  const version = ++solveVersion;
  suggested = [];
  autoPlaying = false;
  lesson = null;

  if (!hintEnabled) {
    showFreeMessage();
    refreshControls();
    return;
  }

  setMessage(() => [t("Đang tìm lời giải…"), t("Lần đầu có thể mất vài giây.")]);
  refreshControls();

  try {
    const moves = await findSolution();
    if (version !== solveVersion) return;
    suggested = moves;
    showRemaining();
    if (!moves.length) setMessage(() => [t("Đã giải xong"), t("Khối đã ở trạng thái hoàn chỉnh.")]);
  } catch (error) {
    if (version !== solveVersion) return;
    const reason = error instanceof Error ? error.message : "Đã xảy ra lỗi không xác định.";
    setMessage(() => [t("Không thể giải"), translateMessage(reason)]);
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

  if (!(lesson && suggested.length) && (!hintEnabled || !suggested.length)) {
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
  if (!autoPlaying) vibrate(12);
  refreshControls();
  await done;
  if (session.cube.isSolved()) {
    sounds.solved();
    vibrate([30, 60, 30]);
  }
}

function vibrate(pattern: number | number[]): void {
  if (settings.get("vibration")) navigator.vibrate?.(pattern);
}

async function userMove(move: string, duration?: number): Promise<void> {
  if (view.isAnimating) return;
  const guided = hintEnabled || lesson !== null;
  const progressed = guided ? advance(suggested, move) : null;
  if (!progressed) solveVersion++;
  session.history.push({ kind: "move", move });
  await turn(move, duration);

  if (progressed) {
    suggested = progressed;
    offTrack = false;
    showRemaining();
    refreshControls();
  } else if (lesson && suggested.length) {
    suggested = recover(suggested, move);
    offTrack = true;
    showRemaining();
    refreshControls();
  } else {
    await updateGuide();
  }
}

function startLesson(next: Lesson): void {
  if (view.isAnimating) return;
  hintEnabled = false;
  autoPlaying = false;
  replaceState(() => session.cube.setState(lessonState(session.cube.size, next, session.cube.kind)));
  view.resetView();
  lesson = next;
  offTrack = false;
  suggested = lessonMoves(next);
  showRemaining();
  refreshControls();
}

/** Thay cả trạng thái và ghi vào lịch sử để hoàn tác được. */
function replaceState(change: () => string[] | void): void {
  if (view.isAnimating) return;
  const before = session.cube.getState();
  const moves = change() || undefined;
  const after = session.cube.getState();
  if (before.join() !== after.join()) {
    session.history.push({ kind: "state", before, after, moves });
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
  lesson = null;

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
  movePad.render(session.cube);
  const pickerButton = byId("btn-picker");
  pickerButton.textContent = session.definition.name;
  // Tên dài (Master Pyraminx) không được xuống dòng.
  pickerButton.style.whiteSpace = "nowrap";
  pickerButton.style.fontSize = session.definition.name.length > 10 ? "14px" : "";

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

attachGestures(
  view,
  (move) => void userMove(move),
  (zoom) => showBadge(`${Math.round(zoom * 100)}%`),
  // Khối đa diện: nhiều phép xoay có thể trông giống nhau trên màn hình.
  () => session.cube.kind === "poly" && showBadge(t("Chưa rõ nước đi — hãy vuốt gần đỉnh hoặc dùng nút bên dưới"))
);

// ---------- Cài đặt ----------

function applyLanguage(): void {
  setLanguage(settings.get("language"));
  localizePage();
}

view.setPowerSave(settings.get("powerSave"));
usePalette(settings.get("palette"));
applyLanguage();
settings.onChange((key) => {
  if (key === "powerSave") view.setPowerSave(settings.get("powerSave"));
  if (key === "sound") {
    sounds.enabled = settings.get("sound");
    sounds.turn();
  }
  if (key === "vibration") vibrate(30);
  if (key === "palette") {
    usePalette(settings.get("palette"));
    view.sync();
  }
  if (key === "language") {
    applyLanguage();
    renderMessage();
  }
  refreshControls();
});

const settingsDialog = createSettingsDialog(settings);
byId("btn-settings").onclick = () => {
  autoPlaying = false;
  refreshControls();
  settingsDialog.open();
};

const learnDialog = createLearnDialog(startLesson);
byId("btn-learn").onclick = () => {
  if (view.isAnimating) return;
  autoPlaying = false;
  refreshControls();
  learnDialog.open(session.cube, session.definition.name);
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
  replaceState(() => void session.cube.reset());
};
btnManual.onclick = () => {
  if (view.isAnimating) return;
  autoPlaying = false;
  manualEditor.open(session.cube, session.definition.name, session.definition.create().getState());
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
