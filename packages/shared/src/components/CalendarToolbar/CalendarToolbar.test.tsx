import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { CalendarToolbar } from './CalendarToolbar';

const base = {
  title: 'Sun, 13 December',
  prevLabel: 'Previous',
  nextLabel: 'Next',
  todayLabel: 'Today',
};

describe('CalendarToolbar', () => {
  it('renders the title and fires navigation callbacks', async () => {
    const onPrev = vi.fn();
    const onNext = vi.fn();
    const onToday = vi.fn();
    render(<CalendarToolbar {...base} onPrev={onPrev} onNext={onNext} onToday={onToday} />);
    expect(screen.getByRole('heading', { name: 'Sun, 13 December' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Previous' }));
    await userEvent.click(screen.getByRole('button', { name: 'Next' }));
    await userEvent.click(screen.getByRole('button', { name: 'Today' }));
    expect(onPrev).toHaveBeenCalledOnce();
    expect(onNext).toHaveBeenCalledOnce();
    expect(onToday).toHaveBeenCalledOnce();
  });

  it('renders the view switch and reports changes', async () => {
    const onViewChange = vi.fn();
    render(
      <CalendarToolbar
        {...base}
        onPrev={() => {}}
        onNext={() => {}}
        onToday={() => {}}
        views={[
          { value: 'day', label: 'Day' },
          { value: 'week', label: 'Week' },
        ]}
        view="day"
        onViewChange={onViewChange}
      />,
    );
    expect(screen.getByRole('radio', { name: 'Day' })).toBeChecked();
    await userEvent.click(screen.getByRole('radio', { name: 'Week' }));
    expect(onViewChange).toHaveBeenCalledWith('week');
  });

  it('omits the view switch without views and renders children', () => {
    render(
      <CalendarToolbar {...base} onPrev={() => {}} onNext={() => {}} onToday={() => {}}>
        <span>Extra</span>
      </CalendarToolbar>,
    );
    expect(screen.queryByRole('radiogroup')).not.toBeInTheDocument();
    expect(screen.getByText('Extra')).toBeInTheDocument();
  });

  describe('with a date picker', () => {
    const open = async () => {
      const onChange = vi.fn();
      render(
        <>
          <CalendarToolbar
            {...base}
            onPrev={() => {}}
            onNext={() => {}}
            onToday={() => {}}
            datePicker={{
              value: '2026-12-13',
              onChange,
              today: '2026-12-10',
              prevLabel: 'Previous month',
              nextLabel: 'Next month',
            }}
          />
          <button type="button">After</button>
        </>,
      );
      const title = screen.getByRole('button', { name: 'Sun, 13 December' });
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      await userEvent.click(title);
      return { onChange, title };
    };

    it('opens it from the title and closes it after a choice', async () => {
      const { onChange, title } = await open();
      expect(title).toHaveAttribute('aria-expanded', 'true');
      const day = (name: string) => screen.getByRole('button', { name });
      expect(day('Sunday, December 13, 2026')).toHaveAttribute('aria-pressed', 'true');
      expect(day('Thursday, December 10, 2026')).toHaveAttribute('aria-current', 'date');
      await userEvent.click(day('Friday, December 18, 2026'));
      expect(onChange).toHaveBeenCalledExactlyOnceWith('2026-12-18');
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(title).toHaveFocus();
    });

    it('can be used and left with the keyboard', async () => {
      const { title } = await open();
      await userEvent.tab();
      expect(screen.getByRole('button', { name: 'Previous month' })).toHaveFocus();
      await userEvent.keyboard('{Escape}');
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(title).toHaveFocus();
      await userEvent.click(title);
      screen.getByRole('button', { name: 'Thursday, January 7, 2027' }).focus();
      while (screen.queryByRole('dialog')) await userEvent.tab();
      expect(screen.getByRole('button', { name: 'After' })).toHaveFocus();
    });
  });
});
