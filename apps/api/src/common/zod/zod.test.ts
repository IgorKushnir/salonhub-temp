import 'reflect-metadata';
import { BadRequestException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { BusinessQueryDto, CreateBusinessDto } from '../../business/dto/business.dto';
import { ZodValidationPipe } from './zod-validation.pipe';

const pipe = new ZodValidationPipe();
const parse = (value: unknown, metatype?: new () => unknown) =>
  pipe.transform(value, { type: 'body', metatype });
const business = {
  type: 'SALON',
  name: 'Nails by Anna',
  slug: 'nails-by-anna',
  category_id: '3f2b8c1e-5d47-4a9b-8c6d-1e2f3a4b5c6d',
};

describe('ZodValidationPipe', () => {
  it('returns a valid body with defaults applied', () => {
    expect(parse(business, CreateBusinessDto)).toEqual({
      ...business,
      currency: 'UAH',
      timezone: 'Europe/Kyiv',
      phones: [],
      social_links: {},
      booking_min_lead_minutes: 60,
      booking_max_horizon_days: 60,
    });
  });

  it('coerces query strings', () => {
    expect(parse({ page: '2' }, BusinessQueryDto)).toEqual({
      page: 2,
      page_size: 20,
      sort: 'popular',
    });
  });

  it('answers 400 with the path of every issue', () => {
    const invalid = { ...business, slug: 'Nails By Anna!', phones: [{ number: '12345' }] };
    let error: unknown;
    try {
      parse(invalid, CreateBusinessDto);
    } catch (thrown) {
      error = thrown;
    }
    expect(error).toBeInstanceOf(BadRequestException);
    expect((error as BadRequestException).getResponse()).toMatchObject({
      statusCode: 400,
      code: 'VALIDATION_FAILED',
      issues: [{ path: ['slug'] }, { path: ['phones', 0, 'number'] }],
    });
  });

  it('leaves parameters without a schema alone', () => {
    expect(parse('42', String)).toBe('42');
    expect(parse({ any: 1 })).toEqual({ any: 1 });
  });
});
