import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { SlotPicker, type SlotPickerProps } from './SlotPicker';

const slot = (label: string) => ({ value: `2026-01-05T${label}:00Z`, label });
const groups = [
  { label: 'Morning', slots: [slot('09:00'), slot('10:00')] },
  { label: 'Day', slots: [] },
  { label: 'Evening', slots: [slot('17:00')] },
];
function Slots(props: Partial<SlotPickerProps>) {
  const [value, setValue] = useState<string | null>(null);
  return <SlotPicker label="Time" groups={groups} value={value} onChange={setValue} {...props} />;
}

describe('SlotPicker', () => {
  it('is one group of radio buttons with the parts of the day that have times', () => {
    render(<Slots />);
    expect(screen.getByRole('radiogroup', { name: 'Time' })).toBeVisible();
    const parts = screen.getAllByRole('group').filter((el) => el.tagName === 'DIV');
    expect(parts).toHaveLength(2);
    expect(
      within(screen.getByRole('group', { name: 'Morning' })).getAllByRole('radio'),
    ).toHaveLength(2);
    expect(screen.queryByText('Day')).not.toBeInTheDocument();
  });

  it('moves between the parts with the arrow keys', async () => {
    render(<Slots />);
    await userEvent.tab();
    await userEvent.keyboard(' ');
    expect(screen.getByRole('radio', { name: '09:00' })).toBeChecked();
    await userEvent.keyboard('{ArrowDown}{ArrowDown}');
    expect(screen.getByRole('radio', { name: '17:00' })).toBeChecked();
    expect(screen.getAllByRole('radio', { checked: true })).toHaveLength(1);
  });

  it('shows an error', () => {
    render(<Slots error="Choose the time" />);
    expect(screen.getByRole('radiogroup')).toHaveAccessibleDescription('Choose the time');
    expect(screen.getByRole('alert')).toBeVisible();
  });
});
