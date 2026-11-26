import type { StudentAttributes } from '../students/student.entity.js';
import type { Attribute } from './attribute.entity.js';
import type { Criterion } from './criterion.entity.js';

export class RulesValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RulesValidationError';
  }
}

type CriterionToValidate = Pick<
  Criterion,
  'attributeKey' | 'weight' | 'divisor' | 'thresholdType' | 'thresholdValue'
>;

// Level 1: every criterion is complete and uses an existing attribute.
export function validateConfiguration(
  criteria: CriterionToValidate[],
  attributes: Pick<Attribute, 'key'>[],
): void {
  const knownKeys = new Set(attributes.map((attribute) => attribute.key));

  for (const criterion of criteria) {
    const key = criterion.attributeKey;
    if (!knownKeys.has(key)) {
      throw new RulesValidationError(
        `Critère « ${key} » : l'attribut n'existe pas. Créez-le ou retirez ce critère.`,
      );
    }
    if (!Number.isFinite(criterion.weight)) {
      throw new RulesValidationError(
        `Critère « ${key} » : le poids est manquant. Indiquez un nombre.`,
      );
    }
    if (!Number.isFinite(criterion.divisor) || criterion.divisor <= 0) {
      throw new RulesValidationError(
        `Critère « ${key} » : le diviseur doit être un nombre strictement positif.`,
      );
    }
    const hasType = criterion.thresholdType != null;
    const hasValue = criterion.thresholdValue != null;
    if (hasType !== hasValue) {
      throw new RulesValidationError(
        `Critère « ${key} » : le seuil est incomplet. Indiquez son type et sa valeur, ou aucun des deux.`,
      );
    }
    if (hasType && !['minimum', 'maximum'].includes(criterion.thresholdType!)) {
      throw new RulesValidationError(
        `Critère « ${key} » : le type de seuil doit être « minimum » ou « maximum ».`,
      );
    }
  }
}

// Level 2: every student has a value for every criterion (fail fast).
export function validateStudents(
  criteria: Pick<Criterion, 'attributeKey'>[],
  students: { id: number; attributes: StudentAttributes }[],
): void {
  for (const student of students) {
    for (const { attributeKey } of criteria) {
      if (student.attributes[attributeKey] == null) {
        throw new RulesValidationError(
          `Étudiant ${student.id} : valeur manquante pour « ${attributeKey} ». Générez cet attribut avant de lancer le calcul.`,
        );
      }
    }
  }
}
