import { PuzzleRegistry, type PuzzleDefinition } from "../core/PuzzleRegistry";
import { t } from "../i18n/i18n";
import { FACE_COLORS } from "../view/colors";

/** Hình xem trước: một mặt khối với đúng số ô. */
function preview(definition: PuzzleDefinition): HTMLElement {
  const cube = definition.create();
  const { kind } = cube;
  const size = kind === "tower" ? cube.faceColumns(0) : cube.size;
  const cells = kind === "tower" ? size * cube.dims[2] : size * size;
  const grid = document.createElement("span");
  grid.className = `preview ${kind}`;
  grid.style.gridTemplateColumns = `repeat(${size}, 1fr)`;

  for (let i = 0; i < cells; i++) {
    const cell = document.createElement("i");
    cell.style.background = kind === "void" && i === 4 ? "transparent" : kind === "mirror" ? "#d3d9e4" : FACE_COLORS[(i * 5 + Math.floor(i / size)) % 6];
    grid.appendChild(cell);
  }

  return grid;
}

export function createPuzzlePicker(onSelect: (id: string) => void) {
  const dialog = document.getElementById("picker-dialog") as HTMLDialogElement;
  const list = document.getElementById("picker-list")!;

  document.getElementById("btn-picker-close")!.onclick = () => dialog.close();
  dialog.addEventListener("click", (e) => {
    if (e.target === dialog) dialog.close();
  });

  return {
    open(currentId: string): void {
      const groups = new Map<string, PuzzleDefinition[]>();
      for (const p of PuzzleRegistry.getAll()) {
        groups.set(p.category, [...(groups.get(p.category) ?? []), p]);
      }

      list.replaceChildren(
        ...[...groups].flatMap(([category, puzzles]) => {
          const title = document.createElement("h3");
          title.textContent = t(category);
          const grid = document.createElement("div");
          grid.className = "puzzle-grid";

          grid.append(
            ...puzzles.map((p) => {
              const card = document.createElement("button");
              card.type = "button";
              card.className = "puzzle-card";
              card.dataset.id = p.id;
              card.setAttribute("aria-pressed", String(p.id === currentId));
              const name = document.createElement("strong");
              name.textContent = p.name;
              const text = document.createElement("small");
              text.textContent = t(p.description);
              card.append(preview(p), name, text);
              card.onclick = () => {
                dialog.close();
                onSelect(p.id);
              };
              return card;
            })
          );

          return [title, grid];
        })
      );

      dialog.showModal();
    },
  };
}
