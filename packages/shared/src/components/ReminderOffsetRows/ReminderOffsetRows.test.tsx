import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ReminderOffsetRows, type ReminderOffsetRowsLabels } from './ReminderOffsetRows';

const labels: ReminderOffsetRowsLabels = {
  amount: 'Send',
  unit: 'Unit',
  add: 'Add reminder',
  remove: (position) => `Remove reminder ${position}`,
  units: { MINUTES: 'minutes', HOURS: 'hours', DAYS: 'days' },
  full: 'Up to three reminders',
};

describe('ReminderOffsetRows', () => {
  it('adds a 1-hour reminder', async () => {
    const onChange = vi.fn();
    render(<ReminderOffsetRows value={[]} onChange={onChange} labels={labels} max={3} />);
    await userEvent.click(screen.getByRole('button', { name: 'Add reminder' }));
    expect(onChange).toHaveBeenCalledWith([{ amount: 1, unit: 'HOURS' }]);
  });

  it('removes the reminder at its position', async () => {
    const onChange = vi.fn();
    render(
      <ReminderOffsetRows
        value={[
          { amount: 1, unit: 'DAYS' },
          { amount: 2, unit: 'HOURS' },
        ]}
        onChange={onChange}
        labels={labels}
        max={3}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Remove reminder 2' }));
    expect(onChange).toHaveBeenCalledWith([{ amount: 1, unit: 'DAYS' }]);
  });

  it('hides the add button and explains the limit when full', () => {
    render(
      <ReminderOffsetRows
        value={[
          { amount: 1, unit: 'DAYS' },
          { amount: 2, unit: 'HOURS' },
          { amount: 30, unit: 'MINUTES' },
        ]}
        onChange={() => {}}
        labels={labels}
        max={3}
      />,
    );
    expect(screen.queryByRole('button', { name: 'Add reminder' })).toBeNull();
    expect(screen.getByText('Up to three reminders')).toBeInTheDocument();
  });

  it('shows the error of a row', () => {
    render(
      <ReminderOffsetRows
        value={[{ amount: 2, unit: 'HOURS' }]}
        onChange={() => {}}
        labels={labels}
        max={3}
        errors={['Duplicate time']}
      />,
    );
    expect(screen.getByText('Duplicate time')).toBeInTheDocument();
  });
});
