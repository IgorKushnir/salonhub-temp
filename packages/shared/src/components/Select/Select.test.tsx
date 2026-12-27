import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { Select, type SelectOption } from './Select';

const options: SelectOption[] = [
  { value: 'all', label: 'All statuses' },
  { value: 'planned', label: 'Planned' },
  { value: 'done', label: 'Done' },
  { value: 'cancelled', label: 'Cancelled' },
];

describe('Select (single)', () => {
  it('opens at the given option', async () => {
    render(<Select options={options} value={null} onChange={vi.fn()} openAt="done" />);
    screen.getByRole('button').focus();
    await userEvent.keyboard('{ArrowDown}');
    expect(screen.getByRole('option', { name: 'Done' })).toHaveFocus();
    await userEvent.keyboard('{ArrowUp}');
    expect(screen.getByRole('option', { name: 'Planned' })).toHaveFocus();
  });

  it('shows the placeholder, opens and selects an option', async () => {
    const onChange = vi.fn();
    render(<Select options={options} value={null} onChange={onChange} placeholder="Status" />);
    const trigger = screen.getByRole('button', { name: 'Status' });
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    await userEvent.click(trigger);
    expect(screen.getAllByRole('option')).toHaveLength(4);
    await userEvent.click(screen.getByRole('option', { name: 'Done' }));
    expect(onChange).toHaveBeenCalledWith('done');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('shows the selected label and marks it selected', async () => {
    render(<Select options={options} value="planned" onChange={() => {}} />);
    const trigger = screen.getByRole('button');
    expect(trigger).toHaveTextContent('Planned');
    await userEvent.click(trigger);
    expect(screen.getByRole('option', { name: 'Planned' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('option', { name: 'Done' })).toHaveAttribute('aria-selected', 'false');
  });

  it('closes on Escape and returns focus to the trigger', async () => {
    render(<Select options={options} value={null} onChange={() => {}} placeholder="Status" />);
    const trigger = screen.getByRole('button');
    await userEvent.click(trigger);
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it('closes on outside click', async () => {
    render(
      <div>
        <span>outside</span>
        <Select options={options} value={null} onChange={() => {}} />
      </div>,
    );
    await userEvent.click(screen.getByRole('button'));
    await userEvent.click(screen.getByText('outside'));
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('navigates with the arrow keys and selects with Enter', async () => {
    const onChange = vi.fn();
    render(<Select options={options} value={null} onChange={onChange} />);
    screen.getByRole('button').focus();
    await userEvent.keyboard('{ArrowDown}');
    expect(screen.getByRole('option', { name: 'All statuses' })).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}{ArrowDown}');
    expect(screen.getByRole('option', { name: 'Done' })).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    expect(onChange).toHaveBeenCalledWith('done');
  });
});

describe('Select (multiple)', () => {
  function Controlled({ initial = [] as string[] }) {
    const [value, setValue] = useState<string[]>(initial);
    return <Select multiple options={options} value={value} onChange={setValue} placeholder="Status" />;
  }

  it('toggles several options and keeps the menu open', async () => {
    render(<Controlled />);
    await userEvent.click(screen.getByRole('button'));
    expect(screen.getByRole('listbox')).toHaveAttribute('aria-multiselectable', 'true');
    await userEvent.click(screen.getByRole('checkbox', { name: 'Planned' }));
    await userEvent.click(screen.getByRole('checkbox', { name: 'Done' }));
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'Planned' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Done' })).toBeChecked();
    expect(screen.getByRole('button', { name: /Planned, Done/ })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('checkbox', { name: 'Planned' }));
    expect(screen.getByRole('checkbox', { name: 'Planned' })).not.toBeChecked();
  });

  it('supports a custom renderValue', () => {
    render(
      <Select
        multiple
        options={options}
        value={['planned', 'done']}
        onChange={() => {}}
        renderValue={(s) => `Status (${s.length})`}
      />,
    );
    expect(screen.getByRole('button')).toHaveTextContent('Status (2)');
  });
});

describe('Select (searchable)', () => {
  it('focuses the search, filters options and shows the empty label', async () => {
    render(
      <Select
        searchable
        searchPlaceholder="Search"
        emptyLabel="Nothing found"
        options={options}
        value={null}
        onChange={() => {}}
      />,
    );
    await userEvent.click(screen.getByRole('button'));
    const search = screen.getByRole('searchbox', { name: 'Search' });
    expect(search).toHaveFocus();
    await userEvent.type(search, 'cel');
    expect(screen.getAllByRole('option')).toHaveLength(1);
    expect(screen.getByRole('option', { name: 'Cancelled' })).toBeInTheDocument();
    await userEvent.clear(search);
    await userEvent.type(search, 'zzz');
    expect(screen.queryByRole('option')).not.toBeInTheDocument();
    expect(screen.getByText('Nothing found')).toBeInTheDocument();
  });

  it('moves between the search field and options with arrows', async () => {
    render(<Select searchable searchPlaceholder="Search" options={options} value={null} onChange={() => {}} />);
    await userEvent.click(screen.getByRole('button'));
    await userEvent.keyboard('{ArrowDown}');
    expect(screen.getByRole('option', { name: 'All statuses' })).toHaveFocus();
    await userEvent.keyboard('{ArrowUp}');
    expect(screen.getByRole('searchbox')).toHaveFocus();
  });
});

describe('Select (options from outside)', () => {
  const cities: SelectOption[] = [
    { value: '1', label: 'Stepove', description: 'Kyiv region' },
    { value: '2', label: 'Stepove', description: 'Sumy region' },
  ];
  const setup = (props: object = {}) => {
    const onSearchChange = vi.fn();
    const ui = (extra: object = {}) => (
      <Select
        searchable
        options={cities}
        value={null}
        onChange={() => {}}
        onSearchChange={onSearchChange}
        placeholder="City"
        searchPlaceholder="Search"
        emptyLabel="Nothing found"
        loadingLabel="Searching"
        {...props}
        {...extra}
      />
    );
    const { rerender } = render(ui());
    return { onSearchChange, update: (extra: object) => rerender(ui(extra)) };
  };

  it('reports the text and does not filter by itself', async () => {
    const { onSearchChange } = setup();
    await userEvent.click(screen.getByRole('button', { name: 'City' }));
    await userEvent.type(screen.getByRole('searchbox'), 'сте');
    expect(onSearchChange.mock.calls).toEqual([['с'], ['ст'], ['сте']]);
    expect(screen.getAllByRole('option')).toHaveLength(2);
    await userEvent.keyboard('{Escape}');
    expect(onSearchChange).toHaveBeenLastCalledWith('');
  });

  it('does not submit the form around it with Enter in the search', async () => {
    const onSubmit = vi.fn((event: SubmitEvent) => event.preventDefault());
    const form = document.createElement('form');
    form.addEventListener('submit', onSubmit);
    document.body.append(form);
    render(<Select searchable options={options} value={null} onChange={vi.fn()} aria-label="S" />, {
      container: form,
    });
    await userEvent.click(screen.getByRole('button', { name: 'S' }));
    await userEvent.type(screen.getByRole('searchbox'), 'pla{Enter}');
    expect(onSubmit).not.toHaveBeenCalled();
    form.remove();
  });

  it('tells options with one label apart', async () => {
    setup();
    await userEvent.click(screen.getByRole('button', { name: 'City' }));
    expect(screen.getByRole('option', { name: 'Stepove Sumy region' })).toBeVisible();
  });

  it('shows that it loads, then that nothing was found', async () => {
    const { update } = setup({ loading: true });
    await userEvent.click(screen.getByRole('button', { name: 'City' }));
    expect(screen.getByText('Searching')).toBeVisible();
    expect(screen.queryByRole('option')).not.toBeInTheDocument();
    update({ loading: false, options: [] });
    expect(screen.getByText('Nothing found')).toBeVisible();
    expect(screen.queryByText('Searching')).not.toBeInTheDocument();
  });
});
