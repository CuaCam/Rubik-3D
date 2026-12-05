
export abstract class Puzzle {
  public abstract readonly name: string;

  protected state: number[];
  protected permutations: Record<string, number[]> = {};

  constructor(initialState: number[]) {
    this.state = [...initialState];
  }

  public getState(): number[] {
    return [...this.state];
  }

  public setState(nextState: number[]): void {
    if (!Array.isArray(nextState)) {
      throw new Error("Invalid puzzle state: expected an array.");
    }

    if (nextState.length !== this.state.length) {
      throw new Error(
        `Invalid state length: expected ${this.state.length}, got ${nextState.length}.`
      );
    }

    this.state = [...nextState];
  }

  public applyMove(move: string): void {
    const clean = move.trim();

    if (!clean) {
      throw new Error("Move cannot be empty.");
    }

    let baseMove = clean;
    let repetitions = 1;

    if (clean.endsWith("2")) {
      baseMove = clean.slice(0, -1);
      repetitions = 2;
    } else if (clean.endsWith("'")) {
      baseMove = clean.slice(0, -1);
      repetitions = 3;
    }

    const permutation = this.permutations[baseMove];

    if (!permutation) {
      throw new Error(`Invalid move: ${clean}`);
    }

    for (let i = 0; i < repetitions; i++) {
      this.applySingleMove(baseMove);
    }
  }

  public applySequence(moves: string[]): void {
    for (const move of moves) {
      this.applyMove(move);
    }
  }

  private applySingleMove(baseMove: string): void {
    const perm = this.permutations[baseMove];

    if (!perm || perm.length !== this.state.length) {
      throw new Error(`Invalid permutation: ${baseMove}`);
    }

    const nextState = new Array<number>(this.state.length);
    const seen = new Set<number>();

    for (let i = 0; i < this.state.length; i++) {
      const source = perm[i];

      if (
        !Number.isInteger(source) ||
        source < 0 ||
        source >= this.state.length ||
        seen.has(source)
      ) {
        throw new Error(`Corrupted permutation: ${baseMove}`);
      }

      seen.add(source);
      nextState[i] = this.state[source];
    }

    this.state = nextState;
  }

  public scramble(steps = 20): string[] {
    if (!Number.isInteger(steps) || steps < 0) {
      throw new Error("Scramble steps must be a non-negative integer.");
    }

    const moves = this.getScrambleMoves();
    const sequence: string[] = [];
    let previousLayer = "";

    // "2R'" -> "2R": không xoay cùng một lớp hai lần liên tiếp.
    const layerOf = (move: string) => move.replace(/['2]$/, "");

    for (let i = 0; i < steps; i++) {
      const available = moves.filter(
        move => layerOf(move) !== previousLayer
      );

      const move =
        available[Math.floor(Math.random() * available.length)];

      this.applyMove(move);
      sequence.push(move);
      previousLayer = layerOf(move);
    }

    return sequence;
  }

  protected getScrambleMoves(): string[] {
    return this.getAvailableMoves();
  }

  public abstract reset(): void;
  public abstract isSolved(): boolean;
  public abstract getAvailableMoves(): string[];
}

