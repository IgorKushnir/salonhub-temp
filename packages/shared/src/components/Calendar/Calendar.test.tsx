import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { Calendar } from './Calendar';

const labels = { prevLabel: 'Previous month', nextLabel: 'Next month' };

describe('Calendar', () => {
  it('shows the month of the selected date with a 6-week grid', () => {
    render(<Calendar value="2026-12-13" onChange={() => {}} today="2026-12-13" {...labels} />);
    expect(screen.getByText('December 2026')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /20\d\d/ })).toHaveLength(42);
  });

  it('starts the week on Monday by default and on Sunday when configured', () => {
    const { container, rerender } = render(<Calendar value="2026-12-13" onChange={() => {}} {...labels} />);
    const header = () => Array.from(container.querySelectorAll('[aria-hidden="true"].grid > div')).map((d) => d.textContent);
    expect(header()[0]).toBe('Mon');
    expect(header()[6]).toBe('Sun');
    rerender(<Calendar value="2026-12-13" weekStartsOn={0} onChange={() => {}} {...labels} />);
    expect(header()[0]).toBe('Sun');
    expect(header()[1]).toBe('Mon');
  });

  it('marks selected and today days', () => {
    render(<Calendar value="2026-12-13" today="2026-12-15" onChange={() => {}} {...labels} />);
    expect(screen.getByRole('button', { name: /December 13, 2026/ })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: /December 13, 2026/ })).toHaveClass('bg-primary');
    expect(screen.getByRole('button', { name: /December 15, 2026/ })).toHaveAttribute('aria-current', 'date');
    expect(screen.getByRole('button', { name: /December 14, 2026/ })).not.toHaveAttribute('aria-pressed', 'true');
  });

  it('calls onChange with an ISO date', async () => {
    const onChange = vi.fn();
    render(<Calendar value="2026-12-13" onChange={onChange} {...labels} />);
    await userEvent.click(screen.getByRole('button', { name: /December 14, 2026/ }));
    expect(onChange).toHaveBeenCalledWith('2026-12-14');
  });

  it('navigates between months and reports the change', async () => {
    const onMonthChange = vi.fn();
    render(<Calendar value="2026-12-13" onChange={() => {}} onMonthChange={onMonthChange} {...labels} />);
    await userEvent.click(screen.getByRole('button', { name: 'Next month' }));
    expect(screen.getByText('January 2027')).toBeInTheDocument();
    expect(onMonthChange).toHaveBeenCalledWith('2027-01-01');
    await userEvent.click(screen.getByRole('button', { name: 'Previous month' }));
    await userEvent.click(screen.getByRole('button', { name: 'Previous month' }));
    expect(screen.getByText('November 2026')).toBeInTheDocument();
  });

  it('jumps to the month of a day from an adjacent month when selected', async () => {
    function Controlled() {
      const [value, setValue] = useState<string | null>('2026-12-13');
      return <Calendar value={value} onChange={setValue} {...labels} />;
    }
    render(<Controlled />);
    await userEvent.click(screen.getByRole('button', { name: /January 3, 2027/ }));
    expect(screen.getByText('January 2027')).toBeInTheDocument();
    expect(within(screen.getByText('January 2027').parentElement!.parentElement!).getAllByRole('button', { pressed: true })).toHaveLength(1);
  });

  it('localizes month and weekday names', () => {
    render(<Calendar value="2026-12-13" locale="uk" onChange={() => {}} {...labels} />);
    expect(screen.getByText('Грудень 2026')).toBeInTheDocument();
  });
});
