/**
 * Tìm kiếm hai chiều (BFS từ trạng thái hiện tại và từ trạng thái đã giải).
 * Dùng cho các khối nhỏ mà không có thuật toán chuyên biệt. Có giới hạn số
 * trạng thái lưu để không làm đầy bộ nhớ trên điện thoại.
 */
export interface SearchMove {
  name: string;
  permutation: number[];
}

const MAX_STATES = 1_600_000;

function hashOf(state: Uint8Array): number {
  let a = 0x811c9dc5;
  let b = 0x9747b28c;
  for (let i = 0; i < state.length; i++) {
    a = Math.imul(a ^ (state[i] + 1), 16777619);
    b = Math.imul(b + state[i] * 131 + i, 0x85ebca6b);
    b ^= b >>> 13;
  }
  // 32 bit + 21 bit: vừa trong số nguyên an toàn của JavaScript.
  return (a >>> 0) * 2097152 + ((b >>> 0) & 0x1fffff);
}

const apply = (state: Uint8Array, permutation: number[]) => {
  const next = new Uint8Array(state.length);
  for (let i = 0; i < next.length; i++) next[i] = state[permutation[i]];
  return next;
};

/** `inverse[i]` là chỉ số của nước đi ngược lại nước i. Trả về null nếu quá xa. */
export function bidirectional(
  moves: SearchMove[],
  inverse: number[],
  start: number[],
  goal: number[],
  maxStates = MAX_STATES
): string[] | null {
  const from = Uint8Array.from(start);
  const to = Uint8Array.from(goal);
  if (hashOf(from) === hashOf(to)) return [];

  const sides = [
    { seen: new Map<number, number>([[hashOf(from), -1]]), frontier: [from] as Uint8Array[] },
    { seen: new Map<number, number>([[hashOf(to), -1]]), frontier: [to] as Uint8Array[] },
  ];

  const walk = (side: number, meeting: Uint8Array): number[] => {
    const path: number[] = [];
    let state = meeting;
    for (let move = sides[side].seen.get(hashOf(state))!; move !== -1; move = sides[side].seen.get(hashOf(state))!) {
      path.push(move);
      state = apply(state, moves[inverse[move]].permutation);
    }
    return path;
  };

  while (sides[0].frontier.length && sides[1].frontier.length) {
    if (sides[0].seen.size + sides[1].seen.size > maxStates) return null;

    // Mở rộng phía có ít trạng thái hơn.
    const index = sides[0].frontier.length <= sides[1].frontier.length ? 0 : 1;
    const own = sides[index];
    const other = sides[1 - index];
    const next: Uint8Array[] = [];

    for (const state of own.frontier) {
      for (let m = 0; m < moves.length; m++) {
        const turned = apply(state, moves[m].permutation);
        const hash = hashOf(turned);
        if (own.seen.has(hash)) continue;
        own.seen.set(hash, m);

        if (other.seen.has(hash)) {
          // Phía xuất phát: đi các nước tìm được; phía đích: đi nước ngược lại.
          const head = walk(0, turned).reverse();
          const tail = walk(1, turned).map((move) => inverse[move]);
          const solution = [...head, ...tail].map((move) => moves[move].name);
          return solution;
        }
        next.push(turned);
      }
    }

    own.frontier = next;
  }

  return null;
}
