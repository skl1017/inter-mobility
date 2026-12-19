// Pure function: data in, assignment out, no database access.
//
// Minimum cost assignment: the cost of a placed student is the rank of the
// wish they get (1 = favourite). Students are taken in ranking order, best
// first. Each one is placed if a seat can be found for them, at the lowest
// total cost: a free seat, or a seat freed by moving placed students to
// another of their wishes. A placed student is moved, never removed. So:
// 1. as many students as possible are placed, the best ranked first when
//    seats are short;
// 2. among these students, the sum of the wish ranks is the lowest possible.
import {
  type Assignment,
  checkRanking,
  type MatchingInput,
  type MatchingResult,
} from './gale-shapley.js';

// What the algorithm knows while it places the students.
type State = {
  seats: Map<number, number>;
  wishes: Map<number, number[]>;
  // Destination id → placed student ids.
  held: Map<number, number[]>;
};

// One step of a path: a placed student leaves `from` for another wish.
type Move = { from: number; studentId: number };

// Cheapest known way to give one more student to each destination: its cost,
// and the move that reached it (none when the newcomer goes there directly).
type Paths = { distance: Map<number, number>; moves: Map<number, Move> };

// Places the students one by one, best ranked first, and returns where each
// one ends up. The result is computed in one block: no rounds to show.
export function minCostAssignment(input: MatchingInput): MatchingResult {
  const rank = new Map(input.ranking.map((id, position) => [id, position]));
  checkRanking(input, rank);
  const state: State = {
    seats: new Map(input.destinations.map((d) => [d.id, d.seats])),
    wishes: new Map(input.students.map((s) => [s.id, s.wishes])),
    held: new Map(input.destinations.map((d) => [d.id, []])),
  };
  const byRank = [...input.students].sort(
    (a, b) => rank.get(a.id)! - rank.get(b.id)!,
  );
  for (const { id } of byRank) placeStudent(state, id);
  return { assignment: toAssignment(input, state), rounds: [] };
}

// Rank of a destination in the wishes of a student (1 = favourite).
function cost(state: State, studentId: number, destinationId: number): number {
  return state.wishes.get(studentId)!.indexOf(destinationId) + 1;
}

// Places the newcomer along the cheapest path that ends on a free seat;
// leaves them without a place when no such path exists.
function placeStudent(state: State, newcomer: number): void {
  const paths = cheapestPaths(state, newcomer);
  const end = cheapestFreeSeat(state, paths);
  if (end !== null) applyPath(state, newcomer, end, paths);
}

// Bellman-Ford from the newcomer: starts from their own wishes, then lowers
// the costs through moves of placed students until nothing changes. The
// assignment built so far is optimal, so no cycle lowers the cost and the
// loop ends after at most one pass per destination.
function cheapestPaths(state: State, newcomer: number): Paths {
  const paths: Paths = { distance: new Map(), moves: new Map() };
  state.wishes.get(newcomer)!.forEach((destinationId, position) => {
    paths.distance.set(destinationId, position + 1);
  });
  let changed = true;
  for (let pass = 0; changed && pass < state.seats.size; pass += 1) {
    changed = false;
    for (const from of state.held.keys()) {
      if (relaxFrom(state, from, paths)) changed = true;
    }
  }
  return paths;
}

// Tries every move out of a destination: a student placed there goes to
// another of their wishes, for the difference between the two wish ranks.
// Keeps each move that makes a destination cheaper to reach; returns true if
// at least one was kept.
function relaxFrom(state: State, from: number, paths: Paths): boolean {
  const base = paths.distance.get(from);
  if (base === undefined) return false;
  let changed = false;
  for (const studentId of state.held.get(from)!) {
    const leave = base - cost(state, studentId, from);
    for (const to of state.wishes.get(studentId)!) {
      const total = leave + cost(state, studentId, to);
      if (to !== from && total < (paths.distance.get(to) ?? Infinity)) {
        paths.distance.set(to, total);
        paths.moves.set(to, { from, studentId });
        changed = true;
      }
    }
  }
  return changed;
}

// Destination with a free seat that is the cheapest to reach; ties go to the
// first destination of the input. Null when no free seat can be reached.
function cheapestFreeSeat(state: State, paths: Paths): number | null {
  let end: number | null = null;
  for (const [destinationId, studentIds] of state.held) {
    const total = paths.distance.get(destinationId);
    const isFree = studentIds.length < state.seats.get(destinationId)!;
    if (
      total !== undefined &&
      isFree &&
      (end === null || total < paths.distance.get(end)!)
    ) {
      end = destinationId;
    }
  }
  return end;
}

// Walks the path back from its end: each moved student takes the seat freed
// by the next one, and the newcomer takes the first freed seat.
function applyPath(
  state: State,
  newcomer: number,
  end: number,
  paths: Paths,
): void {
  let destinationId = end;
  let move = paths.moves.get(destinationId);
  while (move !== undefined) {
    const { from, studentId } = move;
    state.held.get(destinationId)!.push(studentId);
    state.held.set(
      from,
      state.held.get(from)!.filter((placed) => placed !== studentId),
    );
    destinationId = from;
    move = paths.moves.get(destinationId);
  }
  state.held.get(destinationId)!.push(newcomer);
}

// Student id → destination id, or null for the students left without a place.
function toAssignment(input: MatchingInput, state: State): Assignment {
  const assignment: Assignment = new Map(
    input.students.map((s) => [s.id, null]),
  );
  for (const [destinationId, studentIds] of state.held) {
    for (const studentId of studentIds) {
      assignment.set(studentId, destinationId);
    }
  }
  return assignment;
}
