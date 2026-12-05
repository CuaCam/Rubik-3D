import { invertMove, type HistoryEntry } from "../core/History";
import type { CubeNxN } from "../puzzles/cube/CubeNxN";
import { simplify } from "./simplify";

/**
 * Đi ngược lịch sử cho tới khi khối được giải. `probe` mang trạng thái hiện tại
 * và bị thay đổi. Trả về null nếu lịch sử không dẫn về khối đã giải
 * (ví dụ sau khi nhập màu).
 */
export function pathFromHistory(entries: readonly HistoryEntry[], probe: CubeNxN): string[] | null {
  const path: string[] = [];

  for (let i = entries.length - 1; !probe.isSolved(); i--) {
    const entry = entries[i];
    if (!entry) return null;
    const moves = entry.kind === "move" ? [entry.move] : entry.moves;
    if (!moves) return null;

    for (let k = moves.length - 1; k >= 0 && !probe.isSolved(); k--) {
      const back = invertMove(moves[k]);
      probe.applyMove(back);
      path.push(back);
    }
  }

  return simplify(path);
}
