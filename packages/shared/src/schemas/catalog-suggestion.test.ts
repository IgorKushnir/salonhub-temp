import { describe, expect, it } from 'vitest';
import { ID, issues } from '../test/helpers';
import { CatalogSuggestionFormSchema, CreateCatalogSuggestionSchema } from './catalog-suggestion';

const group = { kind: 'GROUP', category_id: ID, name: ' Japanese manicure ' };

describe('catalog suggestions', () => {
  it('trims the name', () => {
    expect(CreateCatalogSuggestionSchema.parse(group).name).toBe('Japanese manicure');
  });

  it.each([
    ['category_id', { ...group, category_id: undefined }],
    ['category_id', { ...group, kind: 'CATEGORY' }],
    ['name', { ...group, name: '  ' }],
    ['name', { ...group, name: 'a'.repeat(121) }],
    ['comment', { ...group, comment: 'a'.repeat(501) }],
  ])('reports %s for %o', (path, input) => {
    expect(issues(CreateCatalogSuggestionSchema, input)).toEqual([path]);
  });

  it('cannot decide about itself', () => {
    expect(CreateCatalogSuggestionSchema.safeParse({ ...group, status: 'APPROVED' }).success).toBe(
      false,
    );
  });

  it('reads empty texts of the dialog as not given', () => {
    expect(
      CatalogSuggestionFormSchema.parse({
        kind: 'CATEGORY',
        category_id: '',
        name: 'Zoo',
        comment: ' ',
      }),
    ).toEqual({ kind: 'CATEGORY', name: 'Zoo' });
    expect(issues(CatalogSuggestionFormSchema, { ...group, category_id: '', comment: '' })).toEqual(
      ['category_id'],
    );
  });

  it('reports a missing category together with the other fields', () => {
    const empty = { kind: 'GROUP', category_id: '', name: '', comment: '' };
    expect(issues(CatalogSuggestionFormSchema, empty)).toEqual(['name', 'category_id']);
  });
});
