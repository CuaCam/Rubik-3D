import { Cube3x3 } from "../puzzles/cube3x3/Cube3x3";
import { COLOR_NAMES, FACE_COLORS } from "../view/colors";

const FACE_TITLES = [
  "U · Trên", "R · Phải", "F · Trước", "D · Dưới", "L · Trái", "B · Sau",
];

const byId = (id: string) => document.getElementById(id)!;

export function createManualEditor(onApply: (state: number[]) => void) {
  const dialog = byId("manual-dialog") as HTMLDialogElement;
  const status = byId("manual-status");
  let state = Cube3x3.createSolvedState();
  let selected = 0;

  function render(): void {
    byId("color-palette").replaceChildren(
      ...FACE_COLORS.map((color, index) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "swatch";
        button.style.background = color;
        button.setAttribute("aria-label", COLOR_NAMES[index]);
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
        label.textContent = title;
        const cells = document.createElement("div");
        cells.className = "cells";

        for (let i = 0; i < 9; i++) {
          const index = face * 9 + i;
          const cell = document.createElement("button");
          cell.type = "button";
          cell.className = "cell";
          cell.style.background = FACE_COLORS[state[index]];
          cell.disabled = i === 4;
          cell.setAttribute("aria-label", `${title}, ô ${i + 1}: ${COLOR_NAMES[state[index]]}`);
          cell.onclick = () => { state[index] = selected; status.textContent = ""; render(); };
          cells.appendChild(cell);
        }

        box.append(label, cells);
        return box;
      })
    );
  }

  byId("btn-manual-close").onclick = () => dialog.close();
  byId("btn-manual-solved").onclick = () => { state = Cube3x3.createSolvedState(); render(); };
  byId("btn-load-manual").onclick = () => {
    const error = Cube3x3.validateState(state);
    if (error) {
      status.textContent = error;
      return;
    }
    dialog.close();
    onApply([...state]);
  };

  return {
    open(current: number[]): void {
      state = [...current];
      status.textContent = "";
      render();
      dialog.showModal();
    },
  };
}
