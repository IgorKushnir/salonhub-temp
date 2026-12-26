import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { Combobox, type ComboboxOption } from './Combobox';

const people: ComboboxOption[] = [
  { value: '1', label: 'Anna Koval', description: '+380501234567' },
  { value: '2', label: 'Anna Bila' },
];

function setup() {
  const onSearchChange = vi.fn();
  const onChange = vi.fn();
  const onAdd = vi.fn();
  function Field() {
    const [value, setValue] = useState<ComboboxOption | null>(null);
    return (
      <Combobox
        label="Client"
        clearLabel="Clear"
        value={value}
        onChange={(option) => {
          onChange(option);
          setValue(option);
        }}
        options={people}
        onSearchChange={onSearchChange}
        action={{ label: 'Add a new one', onSelect: onAdd }}
        status="2 found"
      />
    );
  }
  render(<Field />);
  return { onSearchChange, onChange, onAdd, field: screen.getByRole('combobox') };
}

describe('Combobox', () => {
  it('is a labelled combobox with a listbox of options', async () => {
    const { field, onSearchChange } = setup();
    expect(screen.getByLabelText('Client')).toBe(field);
    expect(field).toHaveAttribute('aria-expanded', 'false');
    await userEvent.type(field, 'an');
    expect(onSearchChange.mock.calls).toEqual([['a'], ['an']]);
    expect(field).toHaveAttribute('aria-expanded', 'true');
    const list = screen.getByRole('listbox', { name: 'Client' });
    expect(field).toHaveAttribute('aria-controls', list.id);
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      'Anna Koval +380501234567',
      'Anna Bila',
      'Add a new one',
    ]);
    expect(screen.getByRole('status')).toHaveTextContent('2 found');
  });

  it('works with the keyboard only', async () => {
    const { field, onChange } = setup();
    await userEvent.tab();
    expect(field).toHaveFocus();
    await userEvent.keyboard('an{ArrowDown}{ArrowDown}');
    const second = screen.getByRole('option', { name: 'Anna Bila' });
    expect(field).toHaveAttribute('aria-activedescendant', second.id);
    expect(second).toHaveAttribute('aria-selected', 'true');
    await userEvent.keyboard('{Enter}');
    expect(onChange).toHaveBeenLastCalledWith(people[1]);
    expect(field).toHaveValue('Anna Bila');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();

    // The next control is the button that removes the choice.
    await userEvent.tab();
    await userEvent.keyboard('{Enter}');
    expect(onChange).toHaveBeenLastCalledWith(null);
    expect(field).toHaveFocus();
    expect(field).toHaveValue('');
  });

  it('closes with Escape and keeps the text', async () => {
    const { field } = setup();
    await userEvent.type(field, 'an{Escape}');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(field).toHaveValue('an');
  });

  it('shows the options after a click, before anything is typed', async () => {
    const { field } = setup();
    await userEvent.click(field);
    expect(screen.getAllByRole('option')).toHaveLength(3);
  });

  it('removes the choice when the user types again', async () => {
    const { field, onChange } = setup();
    await userEvent.click(field);
    await userEvent.click(screen.getByRole('option', { name: /Koval/ }));
    await userEvent.type(field, 'x');
    expect(onChange).toHaveBeenLastCalledWith(null);
  });

  it('gives the typed text to the last line', async () => {
    const { field, onAdd, onChange } = setup();
    await userEvent.type(field, 'Olena');
    await userEvent.click(screen.getByRole('option', { name: 'Add a new one' }));
    expect(onAdd).toHaveBeenCalledExactlyOnceWith('Olena');
    expect(onChange).not.toHaveBeenCalled();
  });
});
