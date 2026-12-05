import { invertMove } from "../core/History";

/**
 * Cập nhật danh sách nước còn lại sau khi người chơi xoay `move`.
 * Nước nửa vòng có thể làm bằng hai lần vuốt. Trả về null nếu đi lệch.
 */
export function advance(remaining: string[], move: string): string[] | null {
  const [next, ...rest] = remaining;
  if (next === undefined) return null;
  if (next === move) return rest;
  if (next.endsWith("2") && next.slice(0, -1) === move.replace("'", "")) return [move, ...rest];
  return null;
}

/** Đi lệch trong bài học: chèn nước sửa lại lên đầu (gộp nếu cùng lớp). */
export function recover(remaining: string[], move: string): string[] {
  return [invertMove(move), ...remaining];
}
