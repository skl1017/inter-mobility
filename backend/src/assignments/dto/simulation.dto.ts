import { BadRequestException } from '@nestjs/common';

export type SimulationDto = { configurationId: number };

// Checks the body of a simulation request.
export function parseSimulationDto(body: unknown): SimulationDto {
  const { configurationId } = (body ?? {}) as Record<string, unknown>;
  if (
    typeof configurationId !== 'number' ||
    !Number.isInteger(configurationId) ||
    configurationId < 1
  ) {
    throw new BadRequestException({
      statusCode: 400,
      error: 'Bad Request',
      message: 'Les données envoyées ne sont pas valides.',
      errors: [
        {
          field: 'configurationId',
          message: "Indiquez l'identifiant d'une configuration, par exemple 1.",
        },
      ],
    });
  }
  return { configurationId };
}
