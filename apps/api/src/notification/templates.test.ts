import { describe, expect, it } from 'vitest';
import { renderCode, renderNotification, resolveLocale } from './templates';

const reminder = {
  template: 'appointment_reminder' as const,
  payload: {
    business: 'Nails by Anna',
    starts_at: '2026-01-06T08:00:00.000Z',
    timezone: 'Europe/Kyiv',
  },
};

describe('message with a code', () => {
  it('names the site in the language of the page', () => {
    expect(renderCode('en', '012345')).toMatch(/^012345 is your SalonHub code/);
    expect(renderCode('ua', '012345')).toMatch(/^012345 — ваш код SalonHub/);
  });
});

describe('notification templates', () => {
  it('uses the language of the recipient and the business time', () => {
    const text = renderNotification({ ...reminder, locale: 'ua' });
    expect(text).toContain('Нагадування: ваш запис у Nails by Anna');
    expect(text).toContain('10:00');
  });
  it('falls back to English', () => {
    expect(resolveLocale('de')).toBe('en');
    expect(resolveLocale(null)).toBe('en');
    expect(renderNotification({ ...reminder, locale: 'de' })).toBe(
      'Reminder: your appointment at Nails by Anna is on 6 Jan 2026, 10:00.',
    );
  });
});
