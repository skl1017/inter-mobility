// Pure function: data in, assignment and rounds out, no database access.

export type Candidate = {
  id: number;
  // Destination ids, favourite first. Only wishes the student is eligible for.
  wishes: number[];
};

export type Place = { id: number; seats: number };

export type MatchingInput = {
  students: Candidate[];
  destinations: Place[];
  // Student ids, best first (from the rules engine). Every destination
  // prefers students in this order.
  ranking: number[];
};

// Student id → destination id, or null when the student gets no place.
export type Assignment = Map<number, number | null>;

// One proposal of a round: a student asks for their next wish.
export type Proposal = {
  studentId: number;
  destinationId: number;
  // 1 = favourite wish.
  wishRank: number;
  // Kept by the destination at the end of the round, or refused.
  held: boolean;
};

// A student held before the round, pushed out by better ranked students.
export type Displacement = { studentId: number; destinationId: number };

export type Round = {
  // 1-based.
  round: number;
  proposals: Proposal[];
  displaced: Displacement[];
  // Students without a seat who still have a wish left: they propose next round.
  freeAfter: number;
};

export type MatchingResult = { assignment: Assignment; rounds: Round[] };

export function checkRanking(
  input: MatchingInput,
  rank: Map<number, number>,
): void {
  for (const student of input.students) {
    if (!rank.has(student.id)) {
      throw new Error(`Étudiant ${student.id} absent du classement.`);
    }
  }
}

// Students propose in rounds: every free student asks for their next wish;
// each destination keeps its best students up to its seats and rejects the
// others. Students and destinations are visited in input order, so two runs
// on the same input give the same rounds.
export function galeShapleyStudents(input: MatchingInput): MatchingResult {
  const rank = new Map(input.ranking.map((id, position) => [id, position]));
  checkRanking(input, rank);
  const seats = new Map(input.destinations.map((d) => [d.id, d.seats]));
  // Destination id → held student ids, best first.
  const held = new Map<number, number[]>(
    input.destinations.map((d) => [d.id, []]),
  );
  const nextWish = new Map(input.students.map((s) => [s.id, 0]));
  const placed = new Set<number>();
  const byRank = (a: number, b: number) => rank.get(a)! - rank.get(b)!;
  const isFree = (student: Candidate) =>
    !placed.has(student.id) &&
    nextWish.get(student.id)! < student.wishes.length;

  const rounds: Round[] = [];
  let proposers = input.students.filter(isFree);
  while (proposers.length > 0) {
    // 1. every free student proposes to their next wish
    const asked: Omit<Proposal, 'held'>[] = [];
    // Destination id → students proposing to it this round.
    const incoming = new Map<number, number[]>();
    for (const student of proposers) {
      const position = nextWish.get(student.id)!;
      nextWish.set(student.id, position + 1);
      const destinationId = student.wishes[position];
      asked.push({
        studentId: student.id,
        destinationId,
        wishRank: position + 1,
      });
      incoming.set(destinationId, [
        ...(incoming.get(destinationId) ?? []),
        student.id,
      ]);
    }

    // 2. each destination keeps its best students up to its seats
    const displaced: Displacement[] = [];
    for (const [destinationId, newcomers] of incoming) {
      const previous = held.get(destinationId)!;
      const kept = [...previous, ...newcomers]
        .sort(byRank)
        .slice(0, seats.get(destinationId)!);
      held.set(destinationId, kept);
      for (const studentId of previous) {
        if (!kept.includes(studentId)) {
          placed.delete(studentId);
          displaced.push({ studentId, destinationId });
        }
      }
      for (const studentId of newcomers) {
        if (kept.includes(studentId)) placed.add(studentId);
      }
    }

    const proposals: Proposal[] = asked.map((proposal) => ({
      ...proposal,
      held: held.get(proposal.destinationId)!.includes(proposal.studentId),
    }));
    proposers = input.students.filter(isFree);
    rounds.push({
      round: rounds.length + 1,
      proposals,
      displaced,
      freeAfter: proposers.length,
    });
  }

  const assignment: Assignment = new Map(
    input.students.map((s) => [s.id, null]),
  );
  for (const [destinationId, studentIds] of held) {
    for (const studentId of studentIds)
      assignment.set(studentId, destinationId);
  }
  return { assignment, rounds };
}
