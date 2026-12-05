/**
 * Lịch sử hoàn tác / làm lại.
 * Mỗi mục là một nước đi, hoặc một lần thay cả trạng thái
 * (xáo trộn, đặt lại, nhập màu).
 */
export type HistoryEntry =
  | { kind: "move"; move: string }
  /** `moves`: các nước tạo ra thay đổi (có khi xáo trộn). */
  | { kind: "state"; before: number[]; after: number[]; moves?: string[] };

export function invertMove(move: string): string {
  if (move.endsWith("2")) return move;
  return move.endsWith("'") ? move.slice(0, -1) : `${move}'`;
}

export class History {
  private past: HistoryEntry[] = [];
  private future: HistoryEntry[] = [];

  constructor(private readonly limit = 500) {}

  public push(entry: HistoryEntry): void {
    this.past.push(entry);
    if (this.past.length > this.limit) this.past.shift();
    this.future = [];
  }

  public get entries(): readonly HistoryEntry[] {
    return this.past;
  }

  public undo(): HistoryEntry | null {
    const entry = this.past.pop();
    if (!entry) return null;
    this.future.push(entry);
    return entry;
  }

  public redo(): HistoryEntry | null {
    const entry = this.future.pop();
    if (!entry) return null;
    this.past.push(entry);
    return entry;
  }

  public get canUndo(): boolean {
    return this.past.length > 0;
  }

  public get canRedo(): boolean {
    return this.future.length > 0;
  }

  public clear(): void {
    this.past = [];
    this.future = [];
  }
}
