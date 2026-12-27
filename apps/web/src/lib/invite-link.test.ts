import { describe, expect, it } from 'vitest';
import { inviteTokenOf } from './invite-link';

const token = 'aB_-'.repeat(11);

describe('inviteTokenOf', () => {
  it.each([`/en/invite/${token}`, `/ua/zaproshennia/${token}`, `/en/invite/${token}?a=1#b`])(
    'finds the token in %s',
    (address) => expect(inviteTokenOf(address)).toBe(token),
  );

  it.each([
    null,
    '',
    '/en/profile',
    '/en/invite/',
    `/en/admin/invite/${token}`,
    `/en/invite/${token}/more`,
    `https://evil.example/en/invite/${token}`,
  ])('finds none in %j', (address) => expect(inviteTokenOf(address)).toBeNull());
});
