import { BadRequestException } from '@nestjs/common';

export type LoginDto = { email: string; password: string };

type FieldError = { field: keyof LoginDto; message: string };

const EMAIL = /^[^\s@]+@[^\s@]+$/;

// Checks the login body. Each error names its field and suggests a fix, so
// the form can show it next to the right input.
export function parseLoginDto(body: unknown): LoginDto {
  const { email, password } = (body ?? {}) as Record<string, unknown>;
  const errors: FieldError[] = [];
  if (typeof email !== 'string' || !EMAIL.test(email.trim())) {
    errors.push({
      field: 'email',
      message: 'Saisissez une adresse email, par exemple nom@example.org.',
    });
  }
  if (typeof password !== 'string' || password === '') {
    errors.push({
      field: 'password',
      message: 'Saisissez votre mot de passe.',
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
  return { email: email as string, password: password as string };
}
