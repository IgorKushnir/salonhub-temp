import { act, screen } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { appTree, renderApp } from '@/test/render';
import { BusinessWeek } from './BusinessWeek';

const monday = { weekday: 1, opens_at: '09:00', closes_at: '19:00', is_closed: false };
const tuesday = { weekday: 2, opens_at: null, closes_at: null, is_closed: true };
const week = <BusinessWeek working_hours={[monday, tuesday]} timezone="Europe/Kyiv" />;
const days = () => screen.getAllByRole('listitem').map((day) => day.textContent);
const marked = () =>
  screen
    .getAllByRole('listitem')
    .filter((day) => day.getAttribute('aria-current') === 'date')
    .map((day) => day.textContent);

describe('BusinessWeek', () => {
  beforeEach(() => vi.useFakeTimers({ now: new Date('2026-05-05T09:00:00Z') }));
  afterEach(() => vi.useRealTimers());

  it('shows seven days; one that was not saved is closed', () => {
    renderApp(week);
    expect(days()).toEqual([
      'Monday09:00–19:00',
      'Tuesday (today)Closed',
      'WednesdayClosed',
      'ThursdayClosed',
      'FridayClosed',
      'SaturdayClosed',
      'SundayClosed',
    ]);
  });

  it('marks the day at the business, not the one of the client', () => {
    // Still Sunday in UTC and everywhere west of it, already Monday in Kyiv.
    vi.setSystemTime(new Date('2026-05-03T21:30:00Z'));
    renderApp(week);
    expect(marked()).toEqual(['Monday (today)09:00–19:00']);
  });

  it('moves the mark at midnight', () => {
    vi.setSystemTime(new Date('2026-05-04T20:59:30Z'));
    renderApp(week);
    expect(marked()[0]).toContain('Monday');
    act(() => vi.advanceTimersByTime(60_000));
    expect(marked()[0]).toContain('Tuesday');
  });

  it('marks no day in the HTML of the server, whose time the client does not share', () => {
    expect(renderToString(appTree(week))).not.toContain('aria-current');
  });
});
