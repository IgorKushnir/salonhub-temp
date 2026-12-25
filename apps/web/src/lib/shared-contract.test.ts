import { CreateBusinessSchema } from '@salonhub/shared';
import sample from '@salonhub/shared/fixtures/sample-business.json';
import { describe, expect, it } from 'vitest';

describe('@salonhub/shared from the web app (ESM)', () => {
  it('parses the sample business', () => {
    expect(CreateBusinessSchema.parse(sample)).toMatchObject({
      slug: 'nails-by-anna',
      currency: 'UAH',
    });
  });
});
