import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';
import type { ZodType } from 'zod';

/**
 * Validates and narrows a request value with a Zod schema.
 * Throws a 400 with a flat list of readable messages.
 */
@Injectable()
export class ZodValidationPipe<T> implements PipeTransform<unknown, T> {
  constructor(private readonly schema: ZodType<T>) {}

  transform(value: unknown): T {
    const result = this.schema.safeParse(value);
    if (result.success) return result.data;
    const messages = result.error.issues.map((issue) => {
      const path = issue.path.length ? `${issue.path.join('.')}: ` : '';
      return `${path}${issue.message}`;
    });
    throw new BadRequestException({ statusCode: 400, message: messages, error: 'Validation failed' });
  }
}

export const zodPipe = <T>(schema: ZodType<T>) => new ZodValidationPipe<T>(schema);
