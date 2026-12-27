import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { LeaderList } from './LeaderList';

describe('LeaderList', () => {
  it('shows the rows in the given order', () => {
    render(
      <LeaderList
        emptyLabel="Nothing"
        items={[
          { key: 'a', name: 'Olha Bila', detail: '3 visits', value: '500.00 UAH' },
          { key: 'b', name: 'Anna Koval', value: '0.00 UAH' },
        ]}
      />,
    );
    const rows = screen.getAllByRole('listitem');
    expect(rows[0]).toHaveTextContent('Olha Bila3 visits500.00 UAH');
    expect(rows[1]).toHaveTextContent('Anna Koval0.00 UAH');
  });

  it('says when there is nothing to show', () => {
    render(<LeaderList items={[]} emptyLabel="Nothing" />);
    expect(screen.getByText('Nothing')).toBeInTheDocument();
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });
});
