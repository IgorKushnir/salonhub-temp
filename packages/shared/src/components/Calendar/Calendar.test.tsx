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
    const { container, rerender } = render(
      <Calendar value="2026-12-13" onChange={() => {}} {...labels} />,
    );
    const header = () =>
      Array.from(container.querySelectorAll('[aria-hidden="true"].grid > div')).map(
        (d) => d.textContent,
      );
    expect(header()[0]).toBe('Mon');
    expect(header()[6]).toBe('Sun');
    rerender(<Calendar value="2026-12-13" weekStartsOn={0} onChange={() => {}} {...labels} />);
    expect(header()[0]).toBe('Sun');
    expect(header()[1]).toBe('Mon');
  });

  it('marks selected and today days', () => {
    render(<Calendar value="2026-12-13" today="2026-12-15" onChange={() => {}} {...labels} />);
    expect(screen.getByRole('button', { name: /December 13, 2026/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByRole('button', { name: /December 13, 2026/ })).toHaveClass('bg-primary');
    expect(screen.getByRole('button', { name: /December 15, 2026/ })).toHaveAttribute(
      'aria-current',
      'date',
    );
    expect(screen.getByRole('button', { name: /December 14, 2026/ })).not.toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('calls onChange with an ISO date', async () => {
    const onChange = vi.fn();
    render(<Calendar value="2026-12-13" onChange={onChange} {...labels} />);
    await userEvent.click(screen.getByRole('button', { name: /December 14, 2026/ }));
    expect(onChange).toHaveBeenCalledWith('2026-12-14');
  });

  it('navigates between months and reports the change', async () => {
    const onMonthChange = vi.fn();
    render(
      <Calendar value="2026-12-13" onChange={() => {}} onMonthChange={onMonthChange} {...labels} />,
    );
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
    expect(
      within(screen.getByText('January 2027').parentElement!.parentElement!).getAllByRole(
        'button',
        { pressed: true },
      ),
    ).toHaveLength(1);
  });

  describe('with limits', () => {
    const limited = { minMonth: '2026-12-13', maxMonth: '2027-01-20', today: '2026-12-13' };

    it('explains days that cannot be chosen and does not choose them', async () => {
      const onChange = vi.fn();
      const isDisabled = (date: string) => date !== '2026-12-14';
      render(
        <Calendar
          value={null}
          onChange={onChange}
          isDisabled={isDisabled}
          {...labels}
          {...limited}
        />,
      );
      const day = screen.getByRole('button', { name: /December 15, 2026/ });
      expect(day).toHaveAttribute('aria-disabled', 'true');
      day.focus();
      expect(day).toHaveFocus();
      await userEvent.click(day);
      await userEvent.keyboard('{Enter}');
      expect(onChange).not.toHaveBeenCalled();
      const free = screen.getByRole('button', { name: /December 14, 2026/ });
      expect(free).not.toHaveAttribute('aria-disabled');
      await userEvent.click(free);
      expect(onChange).toHaveBeenCalledWith('2026-12-14');
    });

    it('does not leave the allowed months', async () => {
      render(<Calendar value={null} onChange={() => {}} {...labels} {...limited} />);
      expect(screen.getByRole('button', { name: 'Previous month' })).toBeDisabled();
      await userEvent.click(screen.getByRole('button', { name: 'Next month' }));
      expect(screen.getByText('January 2027')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Next month' })).toBeDisabled();
      expect(screen.getByRole('button', { name: 'Previous month' })).toBeEnabled();
    });

    it('shows the month it is given', async () => {
      const onMonthChange = vi.fn();
      render(
        <Calendar
          value="2026-12-13"
          month="2027-01-01"
          onMonthChange={onMonthChange}
          onChange={() => {}}
          {...labels}
        />,
      );
      expect(screen.getByText('January 2027')).toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: 'Next month' }));
      expect(onMonthChange).toHaveBeenCalledWith('2027-02-01');
      expect(screen.getByText('January 2027')).toBeInTheDocument();
    });
  });

  it('localizes month and weekday names', () => {
    render(<Calendar value="2026-12-13" locale="uk" onChange={() => {}} {...labels} />);
    expect(screen.getByText('Грудень 2026')).toBeInTheDocument();
  });

  it('has larger days in the large size', () => {
    render(<Calendar value="2026-12-13" size="l" onChange={() => {}} {...labels} />);
    expect(screen.getByRole('button', { name: /December 13, 2026/ })).toHaveClass('size-10');
  });
});
