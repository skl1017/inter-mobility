import { BadRequestException } from '@nestjs/common';
import { ALGORITHMS } from '../../assignments/assignment.js';
import type { ThresholdType } from '../criterion.entity.js';

// Algorithms the assignment can run today (the greedy one comes with #57).
const ALGORITHM_NAMES = Object.keys(ALGORITHMS);

export type ThresholdDto = { type: ThresholdType; value: number };

export type CriterionDto = {
  attribute: string;
  weight: number;
  divisor: number;
  threshold?: ThresholdDto;
};

// Same shape in requests and responses, as in docs/openapi.yaml.
export type ConfigurationDto = {
  name: string;
  algorithm: string;
  criteria: CriterionDto[];
  tieBreakOrder: string[];
};

export type CriterionUpdateDto = {
  weight?: number;
  divisor?: number;
  threshold?: ThresholdDto | null;
};

export type FieldError = { field: string; message: string };

export function configurationError(errors: FieldError[]): BadRequestException {
  return new BadRequestException({
    statusCode: 400,
    error: 'Bad Request',
    message: "La configuration n'est pas valide.",
    errors,
  });
}

type Fields = Record<string, unknown>;

const isObject = (value: unknown): value is Fields =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

function checkWeight(value: unknown, field: string, errors: FieldError[]) {
  if (!isNumber(value)) {
    errors.push({
      field,
      message:
        'Indiquez un nombre, négatif si une valeur haute est défavorable.',
    });
  }
}

function checkDivisor(value: unknown, field: string, errors: FieldError[]) {
  if (!isNumber(value) || value <= 0) {
    errors.push({
      field,
      message:
        'Indiquez un nombre strictement positif, qui ramène la valeur entre 0 et 1 (ex. 4 pour un GPA sur 4).',
    });
  }
}

function checkThreshold(value: unknown, field: string, errors: FieldError[]) {
  if (
    !isObject(value) ||
    (value.type !== 'minimum' && value.type !== 'maximum') ||
    !isNumber(value.value)
  ) {
    errors.push({
      field,
      message:
        'Indiquez un type (« minimum » ou « maximum ») et une valeur numérique, ou retirez le seuil.',
    });
  }
}

function checkCriterion(value: unknown, field: string, errors: FieldError[]) {
  if (!isObject(value)) {
    errors.push({
      field,
      message: 'Chaque critère est un objet avec attribute, weight et divisor.',
    });
    return;
  }
  if (typeof value.attribute !== 'string' || value.attribute === '') {
    errors.push({
      field: `${field}.attribute`,
      message: "Indiquez la clé d'un attribut existant (ex. gpa).",
    });
  }
  checkWeight(value.weight, `${field}.weight`, errors);
  checkDivisor(value.divisor, `${field}.divisor`, errors);
  if (value.threshold !== undefined) {
    checkThreshold(value.threshold, `${field}.threshold`, errors);
  }
}

// Checks the shape of a configuration. Whether its attributes exist is
// checked by the service, against the database.
export function parseConfigurationDto(body: unknown): ConfigurationDto {
  const { name, algorithm, criteria, tieBreakOrder } = isObject(body)
    ? body
    : {};
  const errors: FieldError[] = [];

  if (typeof name !== 'string' || name.trim() === '') {
    errors.push({
      field: 'name',
      message: 'Donnez un nom à la configuration.',
    });
  }
  if (typeof algorithm !== 'string' || !ALGORITHM_NAMES.includes(algorithm)) {
    errors.push({
      field: 'algorithm',
      message: `Choisissez un algorithme disponible : ${ALGORITHM_NAMES.join(', ')}.`,
    });
  }

  const attributes: string[] = [];
  if (!Array.isArray(criteria) || criteria.length === 0) {
    errors.push({
      field: 'criteria',
      message: 'Ajoutez au moins un critère.',
    });
  } else {
    criteria.forEach((criterion: unknown, index) => {
      const field = `criteria[${index}]`;
      checkCriterion(criterion, field, errors);
      const attribute = isObject(criterion) ? criterion.attribute : undefined;
      if (typeof attribute !== 'string') return;
      if (attributes.includes(attribute)) {
        errors.push({
          field: `${field}.attribute`,
          message: `L'attribut « ${attribute} » est déjà utilisé par un autre critère. Retirez le doublon.`,
        });
      }
      attributes.push(attribute);
    });
  }

  const order = Array.isArray(tieBreakOrder) ? tieBreakOrder : undefined;
  const sameAttributes =
    order !== undefined &&
    order.length === attributes.length &&
    new Set(order).size === order.length &&
    attributes.every((attribute) => order.includes(attribute));
  if (!sameAttributes) {
    errors.push({
      field: 'tieBreakOrder',
      message:
        'Listez chaque attribut des critères une seule fois, du plus au moins important pour départager.',
    });
  }

  if (errors.length > 0) throw configurationError(errors);
  return {
    name: (name as string).trim(),
    algorithm: algorithm as string,
    criteria: criteria as CriterionDto[],
    tieBreakOrder: order as string[],
  };
}

// Checks a partial update of one criterion: only the given fields change,
// and `threshold: null` removes the threshold.
export function parseCriterionUpdateDto(body: unknown): CriterionUpdateDto {
  const fields = isObject(body) ? body : {};
  const { weight, divisor, threshold } = fields;
  const errors: FieldError[] = [];

  if (
    weight === undefined &&
    divisor === undefined &&
    threshold === undefined
  ) {
    errors.push({
      field: 'weight',
      message:
        'Indiquez au moins un champ à modifier : weight, divisor ou threshold.',
    });
  }
  if (weight !== undefined) checkWeight(weight, 'weight', errors);
  if (divisor !== undefined) checkDivisor(divisor, 'divisor', errors);
  if (threshold !== undefined && threshold !== null) {
    checkThreshold(threshold, 'threshold', errors);
  }

  if (errors.length > 0) throw configurationError(errors);
  return { weight, divisor, threshold } as CriterionUpdateDto;
}
