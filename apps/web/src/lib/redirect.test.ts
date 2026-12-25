import { describe, expect, it } from 'vitest';
import { safeRedirect } from './redirect';

const origin = 'https://salonhub.example';

describe('safeRedirect', () => {
  it('accepts pages of this site', () => {
    expect(safeRedirect('/ua/profil?tab=1#top', origin)).toBe(`${origin}/ua/profil?tab=1#top`);
  });

  it.each([
    null,
    '',
    'profile',
    'https://evil.example',
    '//evil.example',
    '/\\evil.example',
    '/\t/evil.example',
    'javascript:alert(1)',
  ])('ignores %j', (value) => {
    expect(safeRedirect(value, origin)).toBeNull();
  });

  it('never yields a relative address', () => {
    expect(safeRedirect('/.//evil.example', origin)).toBe(`${origin}//evil.example`);
  });
});
