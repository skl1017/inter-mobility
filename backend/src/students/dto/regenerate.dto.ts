import { BadRequestException } from '@nestjs/common';

export const MAX_SEED = 2147483647;

export type RegenerateDto = {
  // New global seed. Only with targets: 'all', see docs/adr/0010.
  seed?: number;
  // Own seed per field, null clears it. Each key must be a target.
  seeds?: Record<string, number | null>;
  // Everything, or these fields (attribute keys and/or 'wishes').
  targets: 'all' | string[];
};

export type FieldError = { field: string; message: string };

// Same body shape as the other 400 responses of the API.
export function invalidRequest(errors: FieldError[]): BadRequestException {
  return new BadRequestException({
    statusCode: 400,
    error: 'Bad Request',
    message: 'Les données envoyées ne sont pas valides.',
    errors,
  });
}

const SEED_MESSAGE = `Saisissez un entier entre 0 et ${MAX_SEED}.`;

function isSeed(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= 0 &&
    value <= MAX_SEED
  );
}

// Checks the body of a regeneration request. Every problem is reported.
export function parseRegenerateDto(body: unknown): RegenerateDto {
  const input = (
    typeof body === 'object' && body !== null ? body : {}
  ) as Record<string, unknown>;
  const errors: FieldError[] = [];
  const { targets: rawTargets, seed, seeds } = input;

  let targets: 'all' | string[] | null = null;
  if (rawTargets === 'all') {
    targets = 'all';
  } else if (
    Array.isArray(rawTargets) &&
    rawTargets.length > 0 &&
    rawTargets.every((target) => typeof target === 'string' && target !== '') &&
    new Set(rawTargets).size === rawTargets.length
  ) {
    targets = rawTargets as string[];
  } else {
    errors.push({
      field: 'targets',
      message:
        'Indiquez « all » pour tout régénérer, ou la liste des champs à régénérer, sans doublon.',
    });
  }

  const result: RegenerateDto = { targets: targets ?? 'all' };

  if (seed !== undefined) {
    if (!isSeed(seed)) {
      errors.push({ field: 'seed', message: SEED_MESSAGE });
    } else if (targets !== 'all') {
      errors.push({
        field: 'seed',
        message:
          "La seed globale s'applique à toutes les données : choisissez de tout régénérer.",
      });
    } else {
      result.seed = seed;
    }
  }

  if (seeds !== undefined) {
    if (typeof seeds !== 'object' || seeds === null || Array.isArray(seeds)) {
      errors.push({ field: 'seeds', message: 'Indiquez les seeds par champ.' });
    } else {
      const own: Record<string, number | null> = {};
      for (const [key, value] of Object.entries(seeds)) {
        const field = `seeds.${key}`;
        if (targets !== 'all' && !targets?.includes(key)) {
          errors.push({
            field,
            message: `Le champ « ${key} » n'est pas à régénérer.`,
          });
        } else if (value !== null && !isSeed(value)) {
          errors.push({ field, message: SEED_MESSAGE });
        } else {
          own[key] = value as number | null;
        }
      }
      result.seeds = own;
    }
  }

  if (errors.length > 0) {
    throw invalidRequest(errors);
  }
  return result;
}
