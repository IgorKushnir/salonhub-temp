import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { TreeSelect, type TreeNode } from './TreeSelect';

const nodes: TreeNode[] = [
  {
    value: 'nails',
    label: 'Nail service',
    children: [
      { value: 'manicure', label: 'Manicure', children: [{ value: 'french', label: 'French manicure' }, { value: 'gel', label: 'Gel polish' }] },
      { value: 'pedicure', label: 'Pedicure', children: [{ value: 'classic', label: 'Classic pedicure' }] },
    ],
  },
];

function Controlled({ initial = [] as string[] }) {
  const [value, setValue] = useState<string[]>(initial);
  return (
    <TreeSelect
      nodes={nodes}
      value={value}
      onChange={setValue}
      placeholder="Services"
      searchPlaceholder="Search"
      emptyLabel="Nothing found"
    />
  );
}

const open = () => userEvent.click(screen.getByRole('button', { name: /Services/ }));
const box = (name: string) => screen.getByRole('checkbox', { name });

describe('TreeSelect', () => {
  it('renders the hierarchy with levels', async () => {
    render(<Controlled />);
    await open();
    expect(screen.getAllByRole('option')).toHaveLength(6);
    expect(screen.getByRole('option', { name: 'Nail service' })).toHaveAttribute('aria-level', '1');
    expect(screen.getByRole('option', { name: 'French manicure' })).toHaveAttribute('aria-level', '3');
  });

  it('selecting a category selects every item under it', async () => {
    render(<Controlled />);
    await open();
    await userEvent.click(box('Nail service'));
    for (const n of ['Nail service', 'Manicure', 'French manicure', 'Gel polish', 'Pedicure', 'Classic pedicure']) {
      expect(box(n)).toBeChecked();
    }
    expect(screen.getByRole('button', { name: /French manicure, Gel polish, Classic pedicure/ })).toBeInTheDocument();
  });

  it('selecting a sub-category selects only its items and marks the category as partial', async () => {
    render(<Controlled />);
    await open();
    await userEvent.click(box('Manicure'));
    expect(box('French manicure')).toBeChecked();
    expect(box('Gel polish')).toBeChecked();
    expect(box('Classic pedicure')).not.toBeChecked();
    expect(box('Nail service')).toBePartiallyChecked();
  });

  it('checks parents when all children are picked one by one, and unchecks on toggle', async () => {
    render(<Controlled />);
    await open();
    await userEvent.click(box('French manicure'));
    expect(box('Manicure')).toBePartiallyChecked();
    await userEvent.click(box('Gel polish'));
    expect(box('Manicure')).toBeChecked();
    await userEvent.click(box('Manicure'));
    expect(box('French manicure')).not.toBeChecked();
    expect(box('Manicure')).not.toBeChecked();
  });

  it('filters by search and keeps the menu open', async () => {
    render(<Controlled />);
    await open();
    await userEvent.type(screen.getByRole('searchbox'), 'gel');
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Nail service', 'Manicure', 'Gel polish']);
    await userEvent.type(screen.getByRole('searchbox'), 'zzz');
    expect(screen.getByText('Nothing found')).toBeInTheDocument();
  });

  it('shows initial selection in the trigger and supports renderValue', () => {
    render(
      <TreeSelect nodes={nodes} value={['gel']} onChange={() => {}} renderValue={(s) => `${s.length} selected`} />,
    );
    expect(screen.getByRole('button')).toHaveTextContent('1 selected');
  });
});
