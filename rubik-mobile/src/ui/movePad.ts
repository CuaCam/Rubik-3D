import type { CubeNxN } from "../puzzles/cube/CubeNxN";

/**
 * Bàn nút nước đi cho khối đa diện: mỗi trục có một cặp nút ngược/thuận chiều.
 * Chính xác hơn vuốt tay khi một ô thuộc nhiều phép xoay.
 */
export function createMovePad(root: HTMLElement, onMove: (move: string) => void) {
  const buttons = new Map<string, HTMLButtonElement>();

  return {
    render(cube: CubeNxN): void {
      buttons.clear();
      if (cube.kind !== "poly") {
        root.hidden = true;
        root.replaceChildren();
        return;
      }

      const bases = cube.getAvailableMoves().filter((m) => !m.endsWith("'"));
      // Pyraminx có hai hàng: đỉnh (chữ thường) và hai lớp (chữ hoa).
      const groups = [bases.filter((m) => m === m.toLowerCase()), bases.filter((m) => m !== m.toLowerCase())]
        .filter((row) => row.length > 0);
      // Tối đa bốn nước (tám nút) mỗi hàng.
      const rows = groups.flatMap((group) =>
        Array.from({ length: Math.ceil(group.length / 4) }, (_, i) => group.slice(i * 4, i * 4 + 4)));

      root.replaceChildren(
        ...rows.map((row) => {
          const line = document.createElement("div");
          line.className = "pad-row";
          for (const base of row) {
            for (const move of [`${base}'`, base]) {
              const button = document.createElement("button");
              button.type = "button";
              button.textContent = move;
              button.dataset.move = move;
              button.onclick = () => onMove(move);
              buttons.set(move, button);
              line.append(button);
            }
          }
          return line;
        })
      );
      root.hidden = false;
    },

    /** Khoá nút khi đang xoay; tô sáng nước được gợi ý. */
    update(busy: boolean, suggested: string | null): void {
      buttons.forEach((button, move) => {
        button.disabled = busy;
        button.classList.toggle("suggested", move === suggested);
      });
    },
  };
}
