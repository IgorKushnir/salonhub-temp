import { describe, expect, it } from 'vitest';
import { planReminders } from '../rules/reminder';
import { expectValid, issues, NOW } from '../test/helpers';
import { UpdateReminderSettingsSchema } from './reminder';

describe('reminder settings', () => {
  it('validates offsets', () => {
    const check = (...offsets: number[]) => issues(UpdateReminderSettingsSchema, { offsets });
    expectValid(UpdateReminderSettingsSchema, { offsets: [1440, 120], channels: ['PUSH'] });
    expect(check(10_080)).toEqual([]);
    expect(check(0)).toEqual(['offsets.0']);
    expect(check(-5)).toEqual(['offsets.0']);
    expect(check(10_081)).toEqual(['offsets.0']);
    expect(check(120, 120)).toEqual(['offsets.1']);
  });
});

describe('planReminders', () => {
  const now = new Date(NOW);
  const inHours = (hours: number) => ({ starts_at: new Date(now.getTime() + hours * 3_600_000) });
  const settings = { offsets: [1440, 120], channels: ['PUSH' as const, 'SMS' as const] };

  it('skips offsets in the past', () => {
    expect(planReminders(inHours(1), settings, now)).toEqual([]);
    expect(planReminders(inHours(3), settings, now).map((r) => r.offset)).toEqual([120, 120]);
  });
  it('plans one per offset and channel', () => {
    const planned = planReminders(inHours(48), settings, now);
    expect(planned).toHaveLength(4);
    expect(planned[0]).toEqual({
      offset: 1440,
      channel: 'PUSH',
      planned_at: new Date('2026-01-06T08:00:00Z'),
    });
  });
});
