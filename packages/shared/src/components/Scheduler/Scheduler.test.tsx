import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Scheduler, type SchedulerColumn, type SchedulerEvent } from './Scheduler';

const columns: SchedulerColumn[] = [
  { key: 'mon', header: <span>Mon 7</span> },
  { key: 'sat', header: <span>Sat 12</span>, closed: true, closedLabel: 'Day off' },
];

const events: SchedulerEvent[] = [
  { id: '1', columnKey: 'mon', start: '10:00', end: '11:00', title: 'French manicure', subtitle: 'Alvina' },
  { id: '2', columnKey: 'mon', start: '10:30', end: '11:30', title: 'Pedicure' },
  { id: '3', columnKey: 'sat', start: '10:00', end: '11:00', title: 'Hidden' },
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

  it('shows closed columns as a muted block without events', () => {
    render(<Scheduler columns={columns} events={events} />);
    expect(screen.getByText('Day off')).toBeInTheDocument();
    expect(screen.queryByText('Hidden')).not.toBeInTheDocument();
  });

  it('calls onEventClick without triggering onSlotClick', () => {
    const onEventClick = vi.fn();
    const onSlotClick = vi.fn();
    render(<Scheduler columns={columns} events={events} onEventClick={onEventClick} onSlotClick={onSlotClick} />);
    fireEvent.click(screen.getByRole('button', { name: /French manicure/ }));
    expect(onEventClick).toHaveBeenCalledWith(events[0]);
    expect(onSlotClick).not.toHaveBeenCalled();
  });

  it('reports the clicked row of an open column and ignores closed ones', () => {
    const onSlotClick = vi.fn();
    render(<Scheduler columns={columns} startHour={9} endHour={13} onSlotClick={onSlotClick} />);
    fireEvent.click(screen.getByTestId('scheduler-column-mon'), { clientY: 65 });
    expect(onSlotClick).toHaveBeenCalledWith('mon', '10:00');
    fireEvent.click(screen.getByTestId('scheduler-column-sat'), { clientY: 65 });
    expect(onSlotClick).toHaveBeenCalledOnce();
  });

  it('supports other slot sizes', () => {
    const onSlotClick = vi.fn();
    render(<Scheduler columns={columns} startHour={8} endHour={10} slotMinutes={15} slotHeight={20} onSlotClick={onSlotClick} />);
    fireEvent.click(screen.getByTestId('scheduler-column-mon'), { clientY: 45 });
    expect(onSlotClick).toHaveBeenCalledWith('mon', '08:30');
  });
});
