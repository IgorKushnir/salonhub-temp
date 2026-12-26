import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { DataTable } from './DataTable';

const rows = [
  { id: '1', name: 'Anna', price: 100 },
  { id: '2', name: 'Olha', price: 200 },
];

function setup(value = 'price-desc') {
  const onSort = vi.fn();
  const onRowClick = vi.fn();
  render(
    <DataTable
      aria-label="Visits"
      columns={[
        { key: 'name', label: 'Client', cell: ({ name }) => <a href="/x">{name}</a> },
        { key: 'price', label: 'Price', cell: ({ price }) => price, sortKey: 'price' },
        {
          key: 'date',
          label: 'Date',
          cell: () => 'Today',
          sortKey: 'date',
          firstDirection: 'desc',
        },
      ]}
      rows={rows}
      rowKey={({ id }) => id}
      onRowClick={onRowClick}
      actions={({ name }) => <button type="button">Menu of {name}</button>}
      actionsLabel="Actions"
      sort={{
        value,
        onChange: onSort,
        label: 'Sort by',
        options: [
          { value: 'price-desc', label: 'Price, high to low' },
          { value: 'price-asc', label: 'Price, low to high' },
        ],
      }}
    />,
  );
  return { onSort, onRowClick };
}
const header = (name: string) => screen.getByRole('columnheader', { name });

describe('DataTable', () => {
  it('is a table with headers, rows and cells', () => {
    setup();
    const table = screen.getByRole('table', { name: 'Visits' });
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((cell) => cell.textContent),
    ).toEqual(['Client', 'Price', 'Date', 'Actions']);
    const [, first] = within(table).getAllByRole('row');
    expect(within(first!).getAllByRole('cell')).toHaveLength(4);
    expect(first).toHaveTextContent('Anna');
  });

  it('marks the sorted column', () => {
    setup();
    expect(header('Price')).toHaveAttribute('aria-sort', 'descending');
    expect(header('Date')).toHaveAttribute('aria-sort', 'none');
    expect(header('Client')).not.toHaveAttribute('aria-sort');
  });

  it('turns the direction around and starts another column with its own', async () => {
    const { onSort } = setup();
    await userEvent.click(screen.getByRole('button', { name: 'Price' }));
    await userEvent.click(screen.getByRole('button', { name: 'Date' }));
    expect(onSort.mock.calls).toEqual([['price-asc'], ['date-desc']]);
  });

  it('can be sorted with a select where there are no headers', async () => {
    const { onSort } = setup();
    await userEvent.click(screen.getByRole('button', { name: 'Sort by' }));
    await userEvent.click(screen.getByRole('option', { name: 'Price, low to high' }));
    expect(onSort).toHaveBeenCalledExactlyOnceWith('price-asc');
  });

  it('reacts to a click on a row, but not on what is inside', async () => {
    const { onRowClick } = setup();
    await userEvent.click(screen.getByRole('button', { name: 'Menu of Olha' }));
    expect(onRowClick).not.toHaveBeenCalled();
    await userEvent.click(screen.getByText('200'));
    expect(onRowClick).toHaveBeenCalledExactlyOnceWith(rows[1]);
  });
});
