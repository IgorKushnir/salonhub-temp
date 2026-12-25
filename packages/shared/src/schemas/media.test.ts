import { describe, expect, it } from 'vitest';
import { expectValid, ID, issues } from '../test/helpers';
import { CreateMediaSchema, findMediaVariant, MediaSchema } from './media';

const item = {
  owner_type: 'BUSINESS',
  owner_id: ID,
  kind: 'GALLERY',
  storage_key: 'b/1.jpg',
  sort: 2,
};

describe('media', () => {
  it('accepts a gallery item', () => expectValid(CreateMediaSchema, item));

  it('rejects unknown kinds, wrong owners and public URLs', () => {
    expect(issues(CreateMediaSchema, { ...item, kind: 'BANNER' })).toEqual(['kind']);
    expect(issues(CreateMediaSchema, { ...item, kind: 'AVATAR' })).toEqual(['kind']);
    expect(issues(CreateMediaSchema, { ...item, kind: 'LOGO', owner_type: 'USER' })).toEqual([
      'kind',
    ]);
    expect(
      issues(MediaSchema, { ...item, id: ID, variants: [], storage_key: 'https://cdn/x' }),
    ).toEqual(['storage_key']);
  });

  it('falls back to the original when a variant is missing', () => {
    const card = { name: 'card', width: 600, height: 400, format: 'webp' };
    expect(findMediaVariant({ variants: [card] }, 'card')).toEqual(card);
    expect(findMediaVariant({ variants: [card] }, 'thumb')).toBeNull();
  });
});
