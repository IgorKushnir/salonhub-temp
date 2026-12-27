import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { LineChart } from './LineChart';

const data = [
  { label: '1 Dec', value: 0 },
  { label: '8 Dec', value: 500 },
  { label: '15 Dec', value: 1000 },
];

describe('LineChart', () => {
  it('is an image with a text alternative', () => {
    render(<LineChart data={data} aria-label="Income by week" />);
    expect(screen.getByRole('img', { name: 'Income by week' })).toBeInTheDocument();
  });

  it('draws a point and an X label per data item', () => {
    const { container } = render(<LineChart data={data} aria-label="x" />);
    expect(container.querySelectorAll('circle[data-point]')).toHaveLength(3);
    expect(screen.getByText('8 Dec')).toBeInTheDocument();
  });

  it('draws a dotted grid: a vertical line per point and a horizontal one per Y tick', () => {
    const { container } = render(<LineChart data={data} aria-label="x" />);
    expect(container.querySelectorAll('line[data-grid="v"]')).toHaveLength(3);
    expect(container.querySelectorAll('line[data-grid="h"]').length).toBeGreaterThanOrEqual(3);
  });

  it('draws the line with the primary token', () => {
    const { container } = render(<LineChart data={data} aria-label="x" />);
    expect(container.querySelector('path')).toHaveClass('stroke-primary');
  });

  it('places higher values higher up', () => {
    const { container } = render(<LineChart data={data} aria-label="x" />);
    const ys = Array.from(container.querySelectorAll('circle[data-point]')).map((c) => Number(c.getAttribute('cy')));
    expect(ys[0]).toBeGreaterThan(ys[1]!);
    expect(ys[1]).toBeGreaterThan(ys[2]!);
  });

  it('formats Y labels and tooltips', () => {
    render(<LineChart data={data} aria-label="x" formatValue={(v) => `${v} ₴`} />);
    expect(screen.getAllByText('1000 ₴').length).toBeGreaterThan(0);
    expect(screen.getByText('15 Dec: 1000 ₴')).toBeInTheDocument();
  });

  it('shows a flat chart with a 0–4 axis when all values are zero', () => {
    const { container } = render(
      <LineChart data={[{ label: 'a', value: 0 }, { label: 'b', value: 0 }]} aria-label="x" integer />,
    );
    expect(screen.getByText('4')).toBeInTheDocument();
    const ys = new Set(Array.from(container.querySelectorAll('circle[data-point]')).map((c) => c.getAttribute('cy')));
    expect(ys.size).toBe(1);
  });

  it('keeps room for long amounts on the Y axis', () => {
    const { container } = render(<LineChart data={data} aria-label="x" formatValue={(v) => `${v} UAH`} />);
    const axis = container.querySelector('line[data-grid="h"]')!;
    expect(Number(axis.getAttribute('x1'))).toBeGreaterThan(36);
  });

  it('labels only every n-th point when there is no room for all', () => {
    const many = Array.from({ length: 40 }, (_, i) => ({ label: `day ${i}`, value: i }));
    const { container } = render(<LineChart data={many} aria-label="x" />);
    expect(screen.getByText('day 0')).toBeInTheDocument();
    expect(screen.queryByText('day 1')).not.toBeInTheDocument();
    expect(container.querySelectorAll('circle[data-point]')).toHaveLength(40);
  });

  it('copes with a single point and with no data', () => {
    const { container, rerender } = render(<LineChart data={[{ label: 'a', value: 3 }]} aria-label="x" />);
    expect(container.querySelectorAll('circle[data-point]')).toHaveLength(1);
    expect(container.querySelector('path')).toBeNull();
    rerender(<LineChart data={[]} aria-label="x" />);
    expect(container.querySelectorAll('circle[data-point]')).toHaveLength(0);
  });
});
