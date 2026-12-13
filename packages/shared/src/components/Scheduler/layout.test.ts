import { describe, expect, it } from 'vitest';
import { formatMinutes, layoutEvents, toMinutes } from './layout';

describe('time helpers', () => {
  it('converts between HH:mm and minutes', () => {
    expect(toMinutes('09:30')).toBe(570);
    expect(formatMinutes(570)).toBe('09:30');
    expect(formatMinutes(0)).toBe('00:00');
  });
});

describe('layoutEvents', () => {
  const at = (start: number, end: number) => ({ start, end });

  it('gives a lone event the full width', () => {
    expect(layoutEvents([at(60, 120)])).toMatchObject([{ lane: 0, lanes: 1 }]);
  });

  it('keeps back-to-back events in one lane', () => {
    const placed = layoutEvents([at(60, 120), at(120, 180)]);
    expect(placed.map((p) => [p.lane, p.lanes])).toEqual([[0, 1], [0, 1]]);
  });

  it('places overlapping events side by side', () => {
    const placed = layoutEvents([at(60, 120), at(90, 150)]);
    expect(placed.map((p) => [p.lane, p.lanes])).toEqual([[0, 2], [1, 2]]);
  });

  it('reuses a free lane inside a cluster and sizes clusters independently', () => {
    const placed = layoutEvents([at(60, 180), at(90, 120), at(130, 160), at(300, 360)]);
    expect(placed.map((p) => [p.item.start, p.lane, p.lanes])).toEqual([
      [60, 0, 2], [90, 1, 2], [130, 1, 2], [300, 0, 1],
    ]);
  });
});
