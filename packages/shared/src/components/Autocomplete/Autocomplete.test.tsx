import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Autocomplete } from './Autocomplete';

const onSelect = vi.fn();
const onSubmit = vi.fn();
beforeEach(() => vi.clearAllMocks());

const streets = [{ label: 'Main street' }, { label: 'Market street' }];

function Example({ suggestions = streets }: { suggestions?: { label: string }[] }) {
  const [value, setValue] = useState('');
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit(value);
      }}
    >
      <Autocomplete
        label="Address"
        hint="Street and number"
        value={value}
        onChange={setValue}
        suggestions={value ? suggestions : []}
        onSelect={(suggestion) => {
          onSelect(suggestion);
          setValue(suggestion.label);
        }}
        status={`${suggestions.length} suggestions`}
      />
    </form>
  );
}
const field = () => screen.getByRole('combobox', { name: 'Address' });
const list = () => screen.queryByRole('listbox');

describe('Autocomplete', () => {
  it('accepts any text', async () => {
    render(<Example />);
    expect(field()).toHaveAccessibleDescription('Street and number');
    await userEvent.type(field(), 'My own text{Enter}');
    expect(field()).toHaveValue('My own text');
    expect(onSelect).not.toHaveBeenCalled();
    expect(onSubmit).toHaveBeenCalledExactlyOnceWith('My own text');
  });

  it('scrolls to the suggestion chosen with the arrow keys', async () => {
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = function (options) {
      scroll(this.textContent, options);
    };
    render(<Example />);
    await userEvent.type(field(), 'M{ArrowDown}{ArrowDown}');
    expect(scroll.mock.calls).toEqual([
      ['Main street', { block: 'nearest' }],
      ['Market street', { block: 'nearest' }],
    ]);
  });

  it('opens while typing and announces the suggestions', async () => {
    render(<Example />);
    expect(list()).not.toBeInTheDocument();
    expect(field()).toHaveAttribute('aria-expanded', 'false');
    await userEvent.type(field(), 'M');
    expect(field()).toHaveAttribute('aria-expanded', 'true');
    expect(field()).toHaveAttribute('aria-controls', list()!.id);
    expect(screen.getAllByRole('option')).toHaveLength(2);
    expect(screen.getByRole('status')).toHaveTextContent('2 suggestions');
  });

  it('chooses with the mouse and closes', async () => {
    render(<Example />);
    await userEvent.type(field(), 'M');
    await userEvent.click(screen.getByRole('option', { name: 'Market street' }));
    expect(onSelect).toHaveBeenCalledExactlyOnceWith(streets[1]);
    expect(field()).toHaveValue('Market street');
    expect(field()).toHaveFocus();
    expect(list()).not.toBeInTheDocument();
  });

  it('chooses with the arrow keys and Enter, without submitting the form', async () => {
    render(<Example />);
    await userEvent.type(field(), 'M');
    const active = () => document.getElementById(field().getAttribute('aria-activedescendant')!);
    await userEvent.keyboard('{ArrowDown}');
    expect(active()).toHaveTextContent('Main street');
    expect(active()).toHaveAttribute('aria-selected', 'true');
    await userEvent.keyboard('{ArrowUp}');
    expect(active()).toHaveTextContent('Market street');
    await userEvent.keyboard('{ArrowDown}{Enter}');
    expect(onSelect).toHaveBeenCalledExactlyOnceWith(streets[0]);
    expect(onSubmit).not.toHaveBeenCalled();
    await userEvent.keyboard('{Enter}');
    expect(onSubmit).toHaveBeenCalledExactlyOnceWith('Main street');
  });

  it('closes on Escape and when the field loses focus, and keeps the text', async () => {
    render(<Example />);
    await userEvent.type(field(), 'M');
    await userEvent.keyboard('{Escape}');
    expect(list()).not.toBeInTheDocument();
    expect(field()).toHaveValue('M');
    await userEvent.keyboard('a');
    expect(list()).toBeInTheDocument();
    await userEvent.tab();
    expect(list()).not.toBeInTheDocument();
  });

  it('forgets the active suggestion when the user types on', async () => {
    render(<Example />);
    await userEvent.type(field(), 'M');
    await userEvent.keyboard('{ArrowDown}');
    await userEvent.type(field(), 'a');
    expect(field()).not.toHaveAttribute('aria-activedescendant');
  });

  it('shows no empty list', async () => {
    render(<Example suggestions={[]} />);
    await userEvent.type(field(), 'M{ArrowDown}');
    expect(list()).not.toBeInTheDocument();
  });
});
