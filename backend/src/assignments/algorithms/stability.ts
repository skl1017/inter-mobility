// Pure function: data in, blocking pairs out, no database access.
import type { Assignment, MatchingInput } from './gale-shapley.js';

// A student and a destination who would both rather be together than keep
// the assignment: the student prefers it to what they got, and it has a free
// seat or holds a student ranked below them.
export type BlockingPair = { studentId: number; destinationId: number };

// An assignment is stable when this list is empty.
export function findBlockingPairs(
  input: MatchingInput,
  assignment: Assignment,
): BlockingPair[] {
  const rank = new Map(input.ranking.map((id, position) => [id, position]));

  // For each destination: seats left and the worst ranked student it holds.
  const seatsLeft = new Map(input.destinations.map((d) => [d.id, d.seats]));
  const worstHeld = new Map<number, number>();
  for (const [studentId, destinationId] of assignment) {
    if (destinationId === null) continue;
    seatsLeft.set(destinationId, seatsLeft.get(destinationId)! - 1);
    const worst = worstHeld.get(destinationId);
    if (worst === undefined || rank.get(studentId)! > rank.get(worst)!) {
      worstHeld.set(destinationId, studentId);
    }
  }

  const pairs: BlockingPair[] = [];
  for (const student of input.students) {
    const assigned = assignment.get(student.id) ?? null;
    // Only the wishes the student prefers to their current destination.
    const end =
      assigned === null
        ? student.wishes.length
        : student.wishes.indexOf(assigned);
    for (const destinationId of student.wishes.slice(0, end)) {
      const worst = worstHeld.get(destinationId);
      const hasFreeSeat = seatsLeft.get(destinationId)! > 0;
      const prefersStudent =
        worst !== undefined && rank.get(student.id)! < rank.get(worst)!;
      if (hasFreeSeat || prefersStudent) {
        pairs.push({ studentId: student.id, destinationId });
      }
    }
  }
  return pairs;
}
