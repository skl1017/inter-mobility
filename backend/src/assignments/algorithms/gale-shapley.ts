// Pure function: data in, assignment out, no database access.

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

function checkRanking(input: MatchingInput, rank: Map<number, number>): void {
  for (const student of input.students) {
    if (!rank.has(student.id)) {
      throw new Error(`Étudiant ${student.id} absent du classement.`);
    }
  }
}

// Students propose to their wishes in order; each destination keeps its
// best students up to its seats and rejects the others.
export function galeShapleyStudents(input: MatchingInput): Assignment {
  const rank = new Map(input.ranking.map((id, position) => [id, position]));
  checkRanking(input, rank);
  const seats = new Map(input.destinations.map((d) => [d.id, d.seats]));
  const held = new Map<number, Candidate[]>(
    input.destinations.map((d) => [d.id, []]),
  );
  const nextWish = new Map(input.students.map((s) => [s.id, 0]));
  const free = [...input.students];

  let student: Candidate | undefined;
  while ((student = free.shift())) {
    const position = nextWish.get(student.id)!;
    if (position >= student.wishes.length) continue; // no wish left
    nextWish.set(student.id, position + 1);

    const destinationId = student.wishes[position];
    const students = held.get(destinationId)!;
    students.push(student);
    students.sort((a, b) => rank.get(a.id)! - rank.get(b.id)!);
    if (students.length > seats.get(destinationId)!) {
      free.push(students.pop()!); // the worst one tries their next wish
    }
  }

  const assignment: Assignment = new Map(
    input.students.map((s) => [s.id, null]),
  );
  for (const [destinationId, students] of held) {
    for (const s of students) assignment.set(s.id, destinationId);
  }
  return assignment;
}
