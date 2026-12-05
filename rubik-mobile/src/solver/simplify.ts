/** Gộp các nước liên tiếp trên cùng một lớp (R R → R2, R R' → bỏ). */
export function simplify(moves: string[]): string[] {
  const result: { layer: string; turns: number }[] = [];

  for (const move of moves) {
    const layer = move.replace(/['2]$/, "");
    const turns = move.endsWith("2") ? 2 : move.endsWith("'") ? 3 : 1;
    const last = result[result.length - 1];

    if (last?.layer === layer) {
      last.turns = (last.turns + turns) % 4;
      if (last.turns === 0) result.pop();
    } else {
      result.push({ layer, turns });
    }
  }

  return result.map(({ layer, turns }) => layer + ["", "", "2", "'"][turns]);
}
