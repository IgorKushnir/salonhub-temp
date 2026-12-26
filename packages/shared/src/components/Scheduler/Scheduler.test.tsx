import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Scheduler, type SchedulerColumn, type SchedulerEvent } from './Scheduler';

const columns: SchedulerColumn[] = [
  { key: 'mon', header: <span>Mon 7</span> },
  { key: 'sat', header: <span>Sat 12</span>, closed: true, closedLabel: 'Day off' },
];

const events: SchedulerEvent[] = [
  { id: '1', columnKey: 'mon', start: '10:00', end: '11:00', title: 'French manicure', subtitle: 'Alvina' },
  { id: '2', columnKey: 'mon', start: '10:30', end: '11:30', title: 'Pedicure' },
  { id: '3', columnKey: 'sat', start: '10:00', end: '11:00', title: 'On a day off' },
];

describe('Scheduler', () => {
  it('renders column headers and time labels for the visible range', () => {
    render(<Scheduler columns={columns} startHour={9} endHour={12} aria-label="Calendar" />);
    expect(screen.getByRole('region', { name: 'Calendar' })).toBeInTheDocument();
    expect(screen.getByText('Mon 7')).toBeInTheDocument();
    expect(screen.getByText('09:00')).toBeInTheDocument();
    expect(screen.getByText('09:30')).toBeInTheDocument();
    expect(screen.getByText('11:30')).toBeInTheDocument();
    expect(screen.queryByText('12:00')).not.toBeInTheDocument();
  });

  it('positions events by time and splits overlapping ones into lanes', () => {
    render(<Scheduler columns={columns} events={events} startHour={9} endHour={13} />);
    const first = screen.getByRole('button', { name: /French manicure/ });
    const second = screen.getByRole('button', { name: /Pedicure/ });
    expect(first).toHaveStyle({ top: '60px', height: '58px' }); // 10:00 is 2 rows below 09:00
    expect(first.style.left).toBe('0%');
    expect(second.style.left).toBe('50%');
    expect(first.style.width).toBe('calc(50% - 2px)');
  });

  it('shades closed columns, names them and still shows their events', () => {
    render(<Scheduler columns={columns} events={events} startHour={9} endHour={13} />);
    expect(screen.getByText('Day off')).toBeInTheDocument();
    const column = screen.getByTestId('scheduler-column-sat');
    expect(within(column).getByTestId('scheduler-shaded')).toHaveStyle({
      top: '0px',
      height: '240px',
    });
    expect(within(column).getByRole('button', { name: /On a day off/ })).toBeInTheDocument();
  });

  it('calls onEventClick without triggering onSlotClick', () => {
    const onEventClick = vi.fn();
    const onSlotClick = vi.fn();
    render(<Scheduler columns={columns} events={events} onEventClick={onEventClick} onSlotClick={onSlotClick} />);
    fireEvent.click(screen.getByRole('button', { name: /French manicure/ }));
    expect(onEventClick).toHaveBeenCalledWith(events[0]);
    expect(onSlotClick).not.toHaveBeenCalled();
  });

  it('reports the clicked row, also of a closed column, but not of a disabled one', () => {
    const onSlotClick = vi.fn();
    render(
      <Scheduler
        columns={[...columns, { key: 'off', header: 'Ira', disabled: true }]}
        startHour={9}
        endHour={13}
        onSlotClick={onSlotClick}
      />,
    );
    for (const key of ['mon', 'sat', 'off']) {
      fireEvent.click(screen.getByTestId(`scheduler-column-${key}`), { clientY: 65 });
    }
    expect(onSlotClick.mock.calls).toEqual([
      ['mon', '10:00'],
      ['sat', '10:00'],
    ]);
  });

  it('supports other slot sizes', () => {
    const onSlotClick = vi.fn();
    render(<Scheduler columns={columns} startHour={8} endHour={10} slotMinutes={15} slotHeight={20} onSlotClick={onSlotClick} />);
    fireEvent.click(screen.getByTestId('scheduler-column-mon'), { clientY: 45 });
    expect(onSlotClick).toHaveBeenCalledWith('mon', '08:30');
  });

  it('opens an event of a disabled column', () => {
    const onEventClick = vi.fn();
    render(
      <Scheduler
        columns={[{ ...columns[0]!, disabled: true }]}
        events={events}
        onEventClick={onEventClick}
        onSlotClick={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /Pedicure/ }));
    expect(onEventClick).toHaveBeenCalledWith(events[1]);
  });

  it('labels only every step', () => {
    render(
      <Scheduler columns={columns} startHour={9} endHour={11} slotMinutes={15} labelMinutes={30} />,
    );
    expect(screen.getByText('09:30')).toBeInTheDocument();
    expect(screen.queryByText('09:15')).not.toBeInTheDocument();
  });

  it('shades periods inside the visible hours', () => {
    const shaded = [
      { start: '00:00', end: '10:00' },
      { start: '12:00', end: '24:00' },
      { start: '03:00', end: '04:00' },
    ];
    render(<Scheduler columns={[{ ...columns[0]!, shaded }]} startHour={9} endHour={13} />);
    const [morning, evening, ...others] = screen.getAllByTestId('scheduler-shaded');
    expect(morning).toHaveStyle({ top: '0px', height: '60px' });
    expect(evening).toHaveStyle({ top: '180px', height: '60px' });
    expect(others).toEqual([]);
  });

  const event: SchedulerEvent = {
    id: 'x',
    columnKey: 'mon',
    start: '10:00',
    end: '11:00',
    title: 'Manicure',
    subtitle: 'Olena',
    note: 'Completed',
    timeLabel: '10:00 – 11:00',
    ariaLabel: '10:00 – 11:00, Manicure, Olena, Completed',
  };

  it('shows time, title, subtitle and note in this order, with a name for screen readers', () => {
    render(<Scheduler columns={columns} events={[{ ...event, tone: 'success' }]} slotHeight={48} />);
    const button = screen.getByRole('button', { name: event.ariaLabel });
    expect([...button.children].map(({ textContent }) => textContent)).toEqual([
      '10:00 – 11:00',
      'Manicure',
      'Olena',
      'Completed',
    ]);
    expect(button).toHaveClass('bg-success-50');
  });

  it('cuts off the last lines instead of squeezing all of them', () => {
    render(
      <Scheduler
        columns={columns}
        events={[{ ...event, end: '10:30' }]}
        slotMinutes={15}
        slotHeight={24}
      />,
    );
    // The layout itself cannot be measured in jsdom.
    const lines = [...screen.getByRole('button', { name: event.ariaLabel }).children];
    expect(lines).toHaveLength(4);
    for (const line of lines) expect(line).toHaveClass('shrink-0');
  });

  it('keeps the start and the title of a short event in one line', () => {
    render(
      <Scheduler
        columns={columns}
        events={[{ ...event, end: '10:15' }]}
        slotMinutes={15}
        slotHeight={24}
      />,
    );
    const button = screen.getByRole('button', { name: event.ariaLabel });
    expect(button).toHaveTextContent(/^10:00 Manicure$/);
    expect(button).toHaveStyle({ height: '22px' });
  });

  it('draws a very short event as long as a row, without covering the next one', () => {
    render(
      <Scheduler
        columns={columns}
        events={[
          { id: 'a', columnKey: 'mon', start: '10:00', end: '10:05', title: 'A' },
          { id: 'b', columnKey: 'mon', start: '10:05', end: '10:30', title: 'B' },
          { id: 'c', columnKey: 'mon', start: '23:55', end: '24:00', title: 'C' },
        ]}
        startHour={10}
        endHour={24}
        slotMinutes={15}
        slotHeight={24}
      />,
    );
    const [a, b, c] = ['A', 'B', 'C'].map((name) => screen.getByRole('button', { name }));
    expect(a).toHaveStyle({ height: '22px' });
    expect([a!.style.left, b!.style.left]).toEqual(['0%', '50%']);
    // 14 hours of 96 px.
    expect(c).toHaveStyle({ top: `${14 * 96 - 22}px` });
  });

  it('draws the pause below the event, and alone when the event is not in the column', () => {
    render(
      <Scheduler
        columns={columns}
        events={[
          { ...event, pauseEnd: '11:30' },
          { ...event, id: 'y', columnKey: 'sat', start: '09:00', end: '09:00', pauseEnd: '09:30' },
        ]}
        startHour={9}
        endHour={13}
      />,
    );
    const [below, alone] = screen.getAllByTestId('scheduler-pause');
    expect(below).toHaveStyle({ top: '120px', height: '30px' });
    expect(alone).toHaveStyle({ top: '0px', height: '30px' });
    expect(screen.getAllByRole('button')).toHaveLength(1);
  });

  it('marks the current time in one column or in all, and not outside the hours', () => {
    const { rerender } = render(
      <Scheduler columns={columns} startHour={9} now={{ columnKey: 'sat', time: '10:15' }} />,
    );
    const line = within(screen.getByTestId('scheduler-column-sat')).getByTestId('scheduler-now');
    expect(line).toHaveStyle({ top: '75px' });
    expect(screen.getAllByTestId('scheduler-now')).toHaveLength(1);
    rerender(<Scheduler columns={columns} startHour={9} now={{ time: '10:15' }} />);
    expect(screen.getAllByTestId('scheduler-now')).toHaveLength(2);
    rerender(<Scheduler columns={columns} startHour={9} now={{ time: '08:59' }} />);
    expect(screen.queryByTestId('scheduler-now')).not.toBeInTheDocument();
  });

  it('starts at the current time, or else at the given one, and then leaves the scroll alone', () => {
    const { rerender, unmount } = render(
      <Scheduler columns={columns} startHour={0} now={{ time: '12:00' }} scrollTo="09:00" />,
    );
    const box = screen.getByRole('region');
    expect(box.scrollTop).toBe(24 * 30 - 30);
    rerender(<Scheduler columns={columns} startHour={0} now={{ time: '13:00' }} />);
    expect(box.scrollTop).toBe(24 * 30 - 30);
    unmount();
    render(<Scheduler columns={columns} startHour={0} scrollTo="09:00" />);
    expect(screen.getByRole('region').scrollTop).toBe(18 * 30 - 30);
  });
});
