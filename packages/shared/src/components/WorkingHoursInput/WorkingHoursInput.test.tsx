import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { type WorkingDay, WorkingHoursInput } from './WorkingHoursInput';

const names = ['Monday', 'Tuesday', 'Wednesday'];
const open = (weekday: number, opens_at = '09:00', closes_at = '19:00'): WorkingDay => ({
  weekday,
  opens_at,
  closes_at,
  is_closed: false,
});
const closed = (weekday: number): WorkingDay => ({
  weekday,
  opens_at: null,
  closes_at: null,
  is_closed: true,
});

function setup(initial: WorkingDay[], errors?: (string | undefined)[]) {
  const onChange = vi.fn();
  function Example() {
    const [value, setValue] = useState(initial);
    return (
      <WorkingHoursInput
        value={value}
        onChange={(next) => {
          onChange(next);
          setValue(next);
        }}
        weekdayLabel={(weekday) => names[weekday - 1]!}
        opensLabel="opens at"
        closesLabel="closes at"
        closedLabel="Closed"
        errors={errors}
      />
    );
  }
  render(<Example />);
  return onChange;
}

describe('WorkingHoursInput', () => {
  it('shows open and closed days', () => {
    setup([open(1), closed(2)]);
    expect(screen.getByRole('checkbox', { name: 'Monday' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Tuesday' })).not.toBeChecked();
    expect(screen.getByLabelText('Monday: opens at')).toHaveValue('09:00');
    expect(screen.getByLabelText('Monday: closes at')).toHaveValue('19:00');
    expect(screen.getAllByText('Closed')).toHaveLength(1);
    expect(screen.getAllByRole('combobox')).toHaveLength(2);
  });

  it('changes only one day', async () => {
    const onChange = setup([open(1), open(2)]);
    await userEvent.selectOptions(screen.getByLabelText('Tuesday: opens at'), '10:30');
    expect(onChange).toHaveBeenLastCalledWith([open(1), open(2, '10:30')]);
    await userEvent.click(screen.getByRole('checkbox', { name: 'Monday' }));
    expect(onChange).toHaveBeenLastCalledWith([closed(1), open(2, '10:30')]);
    await userEvent.click(screen.getByRole('checkbox', { name: 'Monday' }));
    expect(onChange).toHaveBeenLastCalledWith([open(1), open(2, '10:30')]);
  });

  it('offers every half hour, and a stored time that is not among them', () => {
    setup([open(1, '09:10')]);
    const times = (label: string) =>
      [...screen.getByLabelText<HTMLSelectElement>(label).options].map(({ value }) => value);
    expect(screen.getByLabelText('Monday: opens at')).toHaveValue('09:10');
    expect(times('Monday: closes at')).toHaveLength(48);
    expect(times('Monday: closes at').slice(0, 3)).toEqual(['00:00', '00:30', '01:00']);
    expect(times('Monday: opens at').slice(18, 21)).toEqual(['09:00', '09:10', '09:30']);
  });

  it('shows an error at its day', () => {
    setup([open(1), open(2, '18:00', '09:00')], [undefined, 'Must close later']);
    expect(screen.getByRole('alert')).toHaveTextContent('Must close later');
    expect(screen.getByLabelText('Tuesday: opens at')).toBeInvalid();
    expect(screen.getByLabelText('Tuesday: opens at')).toHaveAccessibleDescription(
      'Must close later',
    );
    expect(screen.getByLabelText('Monday: opens at')).not.toBeInvalid();
  });
});
