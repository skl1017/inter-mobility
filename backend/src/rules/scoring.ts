import type { StudentAttributes } from '../students/student.entity.js';
import type { Criterion, ThresholdType } from './criterion.entity.js';

export type ScoringCriterion = Pick<
  Criterion,
  | 'attributeKey'
  | 'weight'
  | 'divisor'
  | 'thresholdType'
  | 'thresholdValue'
  | 'tieBreakRank'
>;

export type ScoringStudent = { id: number; attributes: StudentAttributes };

// Why a student was eliminated: kept to explain the result.
export type FailedThreshold = {
  attributeKey: string;
  type: ThresholdType;
  threshold: number;
  value: number;
};

export type Evaluation =
  | { studentId: number; eliminated: true; failedThresholds: FailedThreshold[] }
  | {
      studentId: number;
      eliminated: false;
      score: number;
      contributions: Record<string, number>;
    };

// A boolean counts as 1 (true) or 0 (false).
function numericValue(student: ScoringStudent, key: string): number {
  return Number(student.attributes[key]);
}

// Data must be validated first (see validation.ts).
export function evaluateStudent(
  criteria: ScoringCriterion[],
  student: ScoringStudent,
): Evaluation {
  // 1. Thresholds eliminate first, without compensation.
  const failedThresholds: FailedThreshold[] = [];
  for (const criterion of criteria) {
    const { attributeKey, thresholdType, thresholdValue } = criterion;
    if (thresholdType == null || thresholdValue == null) continue;
    const value = numericValue(student, attributeKey);
    const failed =
      thresholdType === 'minimum'
        ? value < thresholdValue
        : value > thresholdValue;
    if (failed) {
      failedThresholds.push({
        attributeKey,
        type: thresholdType,
        threshold: thresholdValue,
        value,
      });
    }
  }
  if (failedThresholds.length > 0) {
    return { studentId: student.id, eliminated: true, failedThresholds };
  }

  // 2. Score = sum of weight × value / divisor.
  const contributions: Record<string, number> = {};
  let score = 0;
  for (const { attributeKey, weight, divisor } of criteria) {
    const contribution =
      (weight * numericValue(student, attributeKey)) / divisor;
    contributions[attributeKey] = contribution;
    score += contribution;
  }
  return { studentId: student.id, eliminated: false, score, contributions };
}

type Retained = Extract<Evaluation, { eliminated: false }>;

// Sort comparator: best student first.
// 3. Ties are broken by contributions in the admin's order, then highest id.
export function compareEvaluations(
  criteria: ScoringCriterion[],
): (a: Retained, b: Retained) => number {
  const tieBreakOrder = [...criteria]
    .sort((x, y) => x.tieBreakRank - y.tieBreakRank)
    .map((criterion) => criterion.attributeKey);

  return (a, b) => {
    if (a.score !== b.score) return b.score - a.score;
    for (const key of tieBreakOrder) {
      const difference = b.contributions[key] - a.contributions[key];
      if (difference !== 0) return difference;
    }
    return b.studentId - a.studentId;
  };
}
