import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { StatCard } from './StatCard';

const card = (change: number | null) => (
  <StatCard label="Revenue" value="500.00 UAH" change={change} changeLabel="than before" />
);

describe('StatCard', () => {
  it('shows the label, value and note', () => {
    render(
      <StatCard label="Revenue" value="500.00 UAH" change={0} changeLabel="x" note="Completed only" />,
    );
    expect(screen.getByRole('heading', { name: 'Revenue' })).toBeInTheDocument();
    expect(screen.getByText('500.00 UAH')).toBeInTheDocument();
    expect(screen.getByText('Completed only')).toBeInTheDocument();
  });

  it.each([
    [50, '+50%', 'text-success-700'],
    [-25, '−25%', 'text-danger-700'],
    [0, '0%', 'text-text-secondary'],
  ])('shows a change of %i with its sign', (change, text, tone) => {
    render(card(change));
    expect(screen.getByTitle('than before')).toHaveTextContent(`${text} than before`);
    expect(screen.getByTitle('than before')).toHaveClass(tone);
  });

  it('shows no percentage when there is nothing to compare with', () => {
    render(card(null));
    expect(screen.queryByText(/%/)).not.toBeInTheDocument();
  });
});
