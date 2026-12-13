import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BarList } from './BarList';

const items = [
  { key: 'a', label: 'French manicure', value: 8 },
  { key: 'b', label: 'Pedicure', value: 2 },
];

describe('BarList', () => {
  it('renders a row with label and value for each item', () => {
    render(<BarList items={items} />);
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect(screen.getByText('French manicure')).toBeInTheDocument();
    expect(screen.getByText('8')).toBeInTheDocument();
  });

  it('scales bars to the largest value', () => {
    const { container } = render(<BarList items={items} />);
    const bars = Array.from(container.querySelectorAll<HTMLElement>('[data-bar]'));
    expect(bars.map((b) => b.style.width)).toEqual(['100%', '25%']);
    expect(bars[0]).toHaveClass('bg-primary');
  });

  it('formats values', () => {
    render(<BarList items={items} formatValue={(v) => `${v} visits`} />);
    expect(screen.getByText('8 visits')).toBeInTheDocument();
  });

  it('shows zero-width bars when every value is zero', () => {
    const { container } = render(<BarList items={[{ key: 'a', label: 'A', value: 0 }]} />);
    expect(container.querySelector<HTMLElement>('[data-bar]')!.style.width).toBe('0%');
  });

  it('shows the empty label when there are no items', () => {
    render(<BarList items={[]} emptyLabel="No data yet" />);
    expect(screen.getByText('No data yet')).toBeInTheDocument();
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });
});
