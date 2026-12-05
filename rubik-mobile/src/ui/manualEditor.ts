import type { CubeNxN } from "../puzzles/cube/CubeNxN";
import { validateFloppy } from "../puzzles/floppy/Floppy";
import { validateState } from "../puzzles/cube/validate";
import { t, translateMessage } from "../i18n/i18n";
import { COLOR_NAMES, FACE_COLORS, FACE_SYMBOLS } from "../view/colors";

const FACE_TITLES = [
  "U · Trên", "R · Phải", "F · Trước", "D · Dưới", "L · Trái", "B · Sau",
];

const byId = (id: string) => document.getElementById(id)!;

export function createManualEditor(onApply: (state: number[], solveAfter: boolean) => void) {
  const dialog = byId("manual-dialog") as HTMLDialogElement;
  const status = byId("manual-status");
  let cube: CubeNxN;
  let solved: number[] = [];
  let state: number[] = [];
  let selected = 0;

  function render(): void {
    const size = cube.size;
    const layout = cube.layout();
    const expected = FACE_COLORS.map((_, c) => solved.filter((v) => v === c).length);
    const counts = FACE_COLORS.map((_, c) => state.filter((v) => v === c).length);

    byId("color-palette").replaceChildren(
      ...FACE_COLORS.map((color, index) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "swatch";
        button.style.background = color;
        button.textContent = `${FACE_SYMBOLS[index]}${counts[index]}`;
        button.classList.toggle("wrong", counts[index] !== expected[index]);
        button.setAttribute("aria-label", `${t(COLOR_NAMES[index])}: ${counts[index]}/${expected[index]}`);
        button.setAttribute("aria-pressed", String(index === selected));
        button.onclick = () => { selected = index; render(); };
        return button;
      })
    );

    byId("faces-grid").replaceChildren(
      ...FACE_TITLES.map((title, face) => {
        const box = document.createElement("div");
        box.className = "face";
        const label = document.createElement("div");
        label.textContent = t(title);
        const cells = document.createElement("div");
        cells.className = "cells";
        cells.style.gridTemplateColumns = `repeat(${size}, 1fr)`;

        const indices = layout.flatMap((s, i) => (s.face === face ? [i] : []));

        for (const [i, index] of indices.entries()) {
          const cell = document.createElement("button");
          cell.type = "button";
          cell.className = "cell";
          cell.style.background = FACE_COLORS[state[index]];
          // Ô tâm của khối lẻ xác định màu của mặt.
          cell.disabled = size % 2 === 1 && indices.length === size * size && i === (size * size - 1) / 2;
          cell.textContent = FACE_SYMBOLS[state[index]];
          cell.setAttribute("aria-label", `${t(title)} ${i + 1}: ${t(COLOR_NAMES[state[index]])}`);
          cell.onclick = () => { state[index] = selected; status.textContent = ""; render(); };
          cells.appendChild(cell);
        }

        box.append(label, cells);
        return box;
      })
    );
  }

  function apply(solveAfter: boolean): void {
    const error = cube.kind === "floppy" ? validateFloppy(state) : validateState(state, cube.size);
    if (error) {
      status.textContent = translateMessage(error);
      return;
    }
    dialog.close();
    onApply([...state], solveAfter);
  }

  byId("btn-manual-close").onclick = () => dialog.close();
  byId("btn-manual-solved").onclick = () => { state = [...solved]; render(); };
  byId("btn-load-manual").onclick = () => apply(false);
  byId("btn-solve-manual").onclick = () => apply(true);

  return {
    open(target: CubeNxN, name: string, solvedState: number[]): void {
      cube = target;
      solved = solvedState;
      state = target.getState();
      status.textContent = "";
      byId("manual-title").textContent = t("Nhập màu khối {n}", { n: name });
      render();
      dialog.showModal();
    },
  };
}
