import { BadRequestException } from '@nestjs/common';
import type { AttributeType } from '../attribute.entity.js';
import type { FieldError } from './configuration.dto.js';

export type AttributeDto = {
  key: string;
  name: string;
  type: AttributeType;
  generation: Record<string, number>;
};

const TYPES: AttributeType[] = ['number', 'integer', 'boolean'];
const KEY_PATTERN = /^[a-z][a-z0-9_]*$/;

export function attributeError(errors: FieldError[]): BadRequestException {
  return new BadRequestException({
    statusCode: 400,
    error: 'Bad Request',
    message: "L'attribut n'est pas valide.",
    errors,
  });
}

type Fields = Record<string, unknown>;

const isObject = (value: unknown): value is Fields =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

// The generation parameters each type needs, and no others. Their values
// (ranges, integers) are checked by the generator, which knows the rules.
const PARAMETERS: Record<AttributeType, string[]> = {
  number: ['min', 'max'],
  integer: ['min', 'max'],
  boolean: ['probability'],
};

// Checks the shape of a new attribute. Its key must be free: the service
// checks that against the database.
export function parseAttributeDto(body: unknown): AttributeDto {
  const { key, name, type, generation } = isObject(body) ? body : {};
  const errors: FieldError[] = [];

  if (typeof key !== 'string' || !KEY_PATTERN.test(key)) {
    errors.push({
      field: 'key',
      message:
        'Clé : lettres minuscules, chiffres et _, commence par une lettre (ex. absences).',
    });
  }
  if (typeof name !== 'string' || name.trim() === '') {
    errors.push({ field: 'name', message: 'Donnez un nom à l’attribut.' });
  }
  if (typeof type !== 'string' || !TYPES.includes(type as AttributeType)) {
    errors.push({
      field: 'type',
      message: 'Choisissez un type : number, integer ou boolean.',
    });
  }

  const parameters =
    typeof type === 'string' && TYPES.includes(type as AttributeType)
      ? PARAMETERS[type as AttributeType]
      : [];
  const values: Record<string, number> = {};
  for (const parameter of parameters) {
    const value = isObject(generation) ? generation[parameter] : undefined;
    if (!isNumber(value)) {
      errors.push({
        field: 'generation',
        message:
          type === 'boolean'
            ? 'Indiquez une probabilité entre 0 et 1.'
            : 'Indiquez un minimum et un maximum numériques.',
      });
      break;
    }
    values[parameter] = value;
  }

  if (errors.length > 0) throw attributeError(errors);
  return {
    key: key as string,
    name: (name as string).trim(),
    type: type as AttributeType,
    generation: values,
  };
}

// Checks a rename: the name is the only field that can change.
export function parseAttributeNameDto(body: unknown): { name: string } {
  const { name } = isObject(body) ? body : {};
  if (typeof name !== 'string' || name.trim() === '') {
    throw attributeError([
      { field: 'name', message: 'Donnez un nom à l’attribut.' },
    ]);
  }
  return { name: name.trim() };
}
