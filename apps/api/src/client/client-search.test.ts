import { describe, expect, it } from 'vitest';
import { clientSearch } from './client-search';

describe('clientSearch', () => {
  it.each([
    ['(050) 123 45', '%05012345%'],
    ['+38 (050)-123', '%38050123%'],
    ['050', '%050%'],
  ])('finds a phone by %s', (search, digits) => {
    expect(clientSearch(search).digits).toBe(digits);
  });

  it.each(['05', 'Anna 050', '()'])('does not look for %s in phones', (search) => {
    expect(clientSearch(search)).not.toHaveProperty('digits');
  });

  it('takes the special characters literally', () => {
    expect(clientSearch('50%_\\').text).toBe('%50\\%\\_\\\\%');
  });

  it('ignores repeated spaces', () => {
    expect(clientSearch('Анна   Коваль').text).toBe('%Анна Коваль%');
  });
});
