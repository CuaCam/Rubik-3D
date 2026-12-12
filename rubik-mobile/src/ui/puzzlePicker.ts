import { PuzzleRegistry, type PuzzleDefinition } from "../core/PuzzleRegistry";
import { t } from "../i18n/i18n";
import { colorOf, FACE_COLORS } from "../view/colors";

/** Hình xem trước: một mặt khối với đúng số ô. */
function polyPreview(id: string): HTMLElement {
  const box = document.createElement("span");
  box.className = "preview poly";
  const color = (i: number) => colorOf(i % 12);
  const polygons: string[] = [];

  if (id === "pyraminx" || id === "master-pyraminx") {
    const layers = id === "pyraminx" ? 3 : 4;
    // Một mặt tứ diện: 9 tam giác nhỏ.
    const P = (i: number, j: number) => `${(50 + (i - j) * (45 / layers)).toFixed(1)},${(10 + (i + j) * (78 / layers)).toFixed(1)}`;
    let n = 0;
    for (let i = 0; i < layers; i++) {
      for (let j = 0; i + j < layers; j++) {
        polygons.push(`<polygon points="${P(i, j)} ${P(i + 1, j)} ${P(i, j + 1)}" fill="${color(n++ % 3 + 1)}"/>`);
        if (i + j < layers - 1) polygons.push(`<polygon points="${P(i + 1, j)} ${P(i, j + 1)} ${P(i + 1, j + 1)}" fill="${color(n++ % 3 + 1)}"/>`);
      }
    }
  } else if (id === "megaminx") {
    // Một mặt Megaminx: ngũ giác tâm, năm cạnh, năm góc.
    const pt = (r: number, k: number) => `${(50 + r * Math.sin((k * Math.PI) / 5)).toFixed(1)},${(52 - r * Math.cos((k * Math.PI) / 5)).toFixed(1)}`;
    polygons.push(`<polygon points="${[0, 2, 4, 6, 8].map((k) => pt(20, k)).join(" ")}" fill="${color(6)}"/>`);
    for (let i = 0; i < 5; i++) {
      const k = i * 2;
      polygons.push(`<polygon points="${pt(20, k)} ${pt(20, k + 2)} ${pt(42, k + 2)} ${pt(42, k)}" fill="${color(i + 1)}"/>`);
      polygons.push(`<polygon points="${pt(20, k)} ${pt(42, k)} ${pt(46, k - 1)} ${pt(42, k - 2)}" fill="${color(i + 7)}"/>`);
    }
  } else if (id === "dino") {
    // Mỗi mặt Dino: bốn tam giác chia bởi hai đường chéo.
    [["0,0 100,0 50,50", 0], ["100,0 100,100 50,50", 1], ["100,100 0,100 50,50", 2], ["0,100 0,0 50,50", 4]]
      .forEach(([points, c]) => polygons.push(`<polygon points="${points}" fill="${color(c as number)}"/>`));
  } else {
    // Một mặt Skewb: thoi ở giữa, bốn tam giác ở góc.
    polygons.push(`<polygon points="50,12 88,50 50,88 12,50" fill="${color(0)}"/>`);
    [["12,12 50,12 12,50", 1], ["88,12 88,50 50,12", 2], ["12,88 12,50 50,88", 4], ["88,88 50,88 88,50", 5]]
      .forEach(([points, c]) => polygons.push(`<polygon points="${points}" fill="${color(c as number)}"/>`));
  }

  box.innerHTML = `<svg viewBox="0 0 100 100" stroke="#05070c" stroke-width="2.5" stroke-linejoin="round">${polygons.join("")}</svg>`;
  return box;
}

function preview(definition: PuzzleDefinition): HTMLElement {
  const cube = definition.create();
  if (cube.kind === "poly") return polyPreview(definition.id);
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
