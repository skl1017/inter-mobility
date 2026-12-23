import { BadRequestException } from '@nestjs/common';
import { ALGORITHMS } from '../assignment.js';

// Without an algorithm, the simulation uses the one of the configuration.
export type SimulationDto = { configurationId: number; algorithm?: string };

// Checks the body of a simulation request.
export function parseSimulationDto(body: unknown): SimulationDto {
  const { configurationId, algorithm } = (body ?? {}) as Record<
    string,
    unknown
  >;
  const errors: { field: string; message: string }[] = [];
  if (
    typeof configurationId !== 'number' ||
    !Number.isInteger(configurationId) ||
    configurationId < 1
  ) {
    errors.push({
      field: 'configurationId',
      message: "Indiquez l'identifiant d'une configuration, par exemple 1.",
    });
  }
  if (
    algorithm !== undefined &&
    (typeof algorithm !== 'string' || !Object.hasOwn(ALGORITHMS, algorithm))
  ) {
    errors.push({
      field: 'algorithm',
      message: `Choisissez un algorithme disponible : ${Object.keys(ALGORITHMS).join(', ')}.`,
    });
  }
  if (errors.length > 0) {
    throw new BadRequestException({
      statusCode: 400,
      error: 'Bad Request',
      message: 'Les données envoyées ne sont pas valides.',
      errors,
    });
  }
  return {
    configurationId: configurationId as number,
    algorithm: algorithm as string | undefined,
  };
}
