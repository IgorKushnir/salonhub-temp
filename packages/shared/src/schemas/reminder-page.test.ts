import { describe, expect, it } from 'vitest';
import { minutesToOffset, offsetToMinutes } from '../rules/reminder';
import { expectValid, issues } from '../test/helpers';
import { SaveReminderSettingsSchema } from './reminder';

describe('SaveReminderSettingsSchema', () => {
  const base = { offsets: [], channels: [], copy_to_roles: [] };

  it('accepts switched-off reminders and up to three reminders', () => {
    expectValid(SaveReminderSettingsSchema, base);
    expectValid(SaveReminderSettingsSchema, {
      ...base,
      offsets: [10_080, 1440, 120],
      channels: ['SMS', 'EMAIL'],
      copy_to_roles: ['OWNER', 'MANAGER', 'EMPLOYEE'],
    });
  });

  it('allows at most three reminders', () => {
    expect(issues(SaveReminderSettingsSchema, { ...base, offsets: [1, 2, 3, 4] })).toEqual([
      'offsets',
    ]);
  });

  it('rejects duplicate offsets and offsets outside 1 to 10080 minutes', () => {
    expect(issues(SaveReminderSettingsSchema, { ...base, offsets: [120, 120] })).toEqual([
      'offsets.1',
    ]);
    expect(issues(SaveReminderSettingsSchema, { ...base, offsets: [0] })).toEqual(['offsets.0']);
    expect(issues(SaveReminderSettingsSchema, { ...base, offsets: [10_081] })).toEqual([
      'offsets.0',
    ]);
  });

  it('does not offer PUSH on the page', () => {
    expect(issues(SaveReminderSettingsSchema, { ...base, channels: ['PUSH'] })).toEqual([
      'channels.0',
    ]);
  });
});

describe('offset units', () => {
  it('converts amounts to minutes and back', () => {
    expect(offsetToMinutes(4, 'HOURS')).toBe(240);
    expect(offsetToMinutes(1, 'DAYS')).toBe(1440);
    expect(minutesToOffset(1440)).toEqual({ amount: 1, unit: 'DAYS' });
    expect(minutesToOffset(120)).toEqual({ amount: 2, unit: 'HOURS' });
    expect(minutesToOffset(90)).toEqual({ amount: 90, unit: 'MINUTES' });
  });
});
