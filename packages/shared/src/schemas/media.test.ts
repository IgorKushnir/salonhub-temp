import { describe, expect, it } from 'vitest';
import { expectValid, ID, issues } from '../test/helpers';
import {
  CreateMediaSchema,
  findMediaVariant,
  MediaSchema,
  UploadBusinessImageSchema,
} from './media';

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

  it('takes gallery images of a procedure and nothing else', () => {
    const image = { ...item, owner_type: 'PROCEDURE' };
    expectValid(CreateMediaSchema, image);
    for (const kind of ['COVER', 'LOGO', 'AVATAR']) {
      expect(issues(CreateMediaSchema, { ...image, kind })).toEqual(['kind']);
    }
  });

  it('takes an upload for a business, its procedures and employees', () => {
    const upload = { owner_type: 'EMPLOYEE', owner_id: ID, kind: 'AVATAR' };
    expectValid(UploadBusinessImageSchema, upload);
    expect(issues(UploadBusinessImageSchema, { ...upload, kind: 'LOGO' })).toEqual(['kind']);
    expect(issues(UploadBusinessImageSchema, { ...upload, owner_type: 'USER' })).toContain(
      'owner_type',
    );
  });

  it('falls back to the original when a variant is missing', () => {
    const card = { name: 'card', width: 600, height: 400, format: 'webp' };
    expect(findMediaVariant({ variants: [card] }, 'card')).toEqual(card);
    expect(findMediaVariant({ variants: [card] }, 'thumb')).toBeNull();
  });
});
