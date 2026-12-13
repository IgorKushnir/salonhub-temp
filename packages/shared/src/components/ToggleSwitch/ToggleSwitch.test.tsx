import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ToggleSwitch } from './ToggleSwitch';

const options = [
  { value: 'day', label: 'Day' },
  { value: 'week', label: 'Week' },
] as const;

describe('ToggleSwitch', () => {
  it('renders a radiogroup with the active option checked', () => {
    render(<ToggleSwitch aria-label="View" options={[...options]} value="week" onChange={() => {}} />);
    expect(screen.getByRole('radiogroup', { name: 'View' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Week' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Day' })).not.toBeChecked();
  });

  it('calls onChange with the clicked value', async () => {
    const onChange = vi.fn();
    render(<ToggleSwitch options={[...options]} value="week" onChange={onChange} />);
    await userEvent.click(screen.getByRole('radio', { name: 'Day' }));
    expect(onChange).toHaveBeenCalledWith('day');
  });

  it('uses the joined style by default', () => {
    render(<ToggleSwitch options={[...options]} value="day" onChange={() => {}} />);
    expect(screen.getByRole('radio', { name: 'Day' })).toHaveClass('h-[46px]', 'bg-surface-muted');
    expect(screen.getByRole('radio', { name: 'Week' })).toHaveClass('border-l');
  });

  it('renders the pills variant with a filled primary active option', () => {
    render(<ToggleSwitch variant="pills" options={[...options]} value="week" onChange={() => {}} />);
    const group = screen.getByRole('radiogroup');
    expect(group).toHaveClass('rounded-lg', 'p-1', 'border-border');
    expect(screen.getByRole('radio', { name: 'Week' })).toHaveClass('bg-primary', 'text-white', 'h-8');
    expect(screen.getByRole('radio', { name: 'Day' })).not.toHaveClass('bg-primary');
    expect(screen.getByRole('radio', { name: 'Day' })).toHaveClass('hover:bg-primary-50');
  });

  it('switches in the pills variant too', async () => {
    const onChange = vi.fn();
    render(<ToggleSwitch variant="pills" options={[...options]} value="week" onChange={onChange} />);
    await userEvent.click(screen.getByRole('radio', { name: 'Day' }));
    expect(onChange).toHaveBeenCalledWith('day');
  });
});
