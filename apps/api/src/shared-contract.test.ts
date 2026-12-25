import { createRequire } from 'node:module';
import type * as Shared from '@salonhub/shared';
import { describe, expect, it } from 'vitest';

// `require` resolves the CommonJS build, which is what the compiled API uses.
const load = createRequire(__filename);

describe('@salonhub/shared from the API (CJS)', () => {
  it('parses the sample business', () => {
    const { CreateBusinessSchema } = load('@salonhub/shared') as typeof Shared;
    const sample: unknown = load('@salonhub/shared/fixtures/sample-business.json');
    expect(load.resolve('@salonhub/shared')).toMatch(/index\.js$/);
    expect(CreateBusinessSchema.parse(sample)).toMatchObject({
      slug: 'nails-by-anna',
      currency: 'UAH',
    });
  });
});
