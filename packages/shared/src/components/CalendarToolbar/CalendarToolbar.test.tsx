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
});
