import {
  RulesValidationError,
  validateConfiguration,
  validateStudents,
} from './validation.js';

const attributes = [{ key: 'english_score' }, { key: 'absences' }];

function criterion(values = {}) {
  return {
    attributeKey: 'english_score',
    weight: 0.3,
    divisor: 990,
    thresholdType: null,
    thresholdValue: null,
    ...values,
  };
}

describe('validateConfiguration', () => {
  it('accepts complete criteria', () => {
    expect(() =>
      validateConfiguration(
        [
          criterion({ thresholdType: 'minimum', thresholdValue: 600 }),
          criterion({ attributeKey: 'absences', weight: -0.1, divisor: 20 }),
        ],
        attributes,
      ),
    ).not.toThrow();
  });

  it('rejects an attribute that does not exist', () => {
    expect(() =>
      validateConfiguration([criterion({ attributeKey: 'age' })], attributes),
    ).toThrow(
      new RulesValidationError(
        "Critère « age » : l'attribut n'existe pas. Créez-le ou retirez ce critère.",
      ),
    );
  });

  it('rejects a missing weight', () => {
    expect(() =>
      validateConfiguration([criterion({ weight: undefined })], attributes),
    ).toThrow('le poids est manquant');
  });

  it.each([0, -990, undefined])('rejects divisor %p', (divisor) => {
    expect(() =>
      validateConfiguration([criterion({ divisor })], attributes),
    ).toThrow('le diviseur doit être un nombre strictement positif');
  });

  it.each([
    { thresholdType: 'minimum', thresholdValue: null },
    { thresholdType: null, thresholdValue: 600 },
  ])('rejects an incomplete threshold %o', (threshold) => {
    expect(() =>
      validateConfiguration([criterion(threshold)], attributes),
    ).toThrow('le seuil est incomplet');
  });

  it('rejects an unknown threshold type', () => {
    expect(() =>
      validateConfiguration(
        [criterion({ thresholdType: 'equal', thresholdValue: 600 })],
        attributes,
      ),
    ).toThrow('le type de seuil doit être « minimum » ou « maximum »');
  });
});

describe('validateStudents', () => {
  const criteria = [{ attributeKey: 'english_score' }];

  it('accepts students with every value, including 0 and false', () => {
    expect(() =>
      validateStudents(
        [...criteria, { attributeKey: 'associative_life' }],
        [{ id: 1, attributes: { english_score: 0, associative_life: false } }],
      ),
    ).not.toThrow();
  });

  it('rejects a student with a missing value', () => {
    expect(() =>
      validateStudents(criteria, [
        { id: 1, attributes: { english_score: 750 } },
        { id: 2, attributes: {} },
      ]),
    ).toThrow(
      new RulesValidationError(
        'Étudiant 2 : valeur manquante pour « english_score ». Générez cet attribut avant de lancer le calcul.',
      ),
    );
  });
});
