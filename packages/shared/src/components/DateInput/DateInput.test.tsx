import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { DateInput } from './DateInput';

const calendarProps = { prevLabel: 'Previous month', nextLabel: 'Next month', locale: 'en' };

function Controlled({ initial = '', ...rest }: { initial?: string; min?: string; max?: string }) {
  const [value, setValue] = useState(initial);
  return (
    <>
      <DateInput
        label="Date"
        value={value}
        onChange={setValue}
        calendarLabel="Open calendar"
        calendarProps={calendarProps}
        placeholder="DD/MM/YYYY"
        {...rest}
      />
      <output data-testid="out">{value}</output>
    </>
  );
}

describe('DateInput', () => {
  it('shows an ISO value as DD/MM/YYYY', () => {
    render(<Controlled initial="2026-12-31" />);
    expect(screen.getByLabelText('Date')).toHaveValue('31/12/2026');
  });

  it('inserts slashes while typing and reports ISO once the date is complete', async () => {
    render(<Controlled />);
    const input = screen.getByLabelText('Date');
    await userEvent.type(input, '3112');
    expect(input).toHaveValue('31/12');
    expect(screen.getByTestId('out')).toBeEmptyDOMElement();
    await userEvent.type(input, '2026');
    expect(input).toHaveValue('31/12/2026');
    expect(screen.getByTestId('out')).toHaveTextContent('2026-12-31');
  });

  it('reports empty for an impossible date', async () => {
    render(<Controlled />);
    await userEvent.type(screen.getByLabelText('Date'), '31022026');
    expect(screen.getByTestId('out')).toBeEmptyDOMElement();
  });

  it('tells an unfinished date from an empty field', async () => {
    const onInvalidChange = vi.fn();
    render(
      <DateInput
        label="Date"
        value=""
        onChange={() => {}}
        onInvalidChange={onInvalidChange}
        calendarLabel="Open calendar"
        calendarProps={calendarProps}
      />,
    );
    await userEvent.type(screen.getByLabelText('Date'), '3');
    expect(onInvalidChange).toHaveBeenLastCalledWith(true);
    await userEvent.clear(screen.getByLabelText('Date'));
    expect(onInvalidChange).toHaveBeenLastCalledWith(false);
  });

  it('clears the value when the text becomes incomplete', async () => {
    render(<Controlled initial="2026-12-31" />);
    await userEvent.type(screen.getByLabelText('Date'), '{Backspace}');
    expect(screen.getByTestId('out')).toBeEmptyDOMElement();
  });

  it('rejects dates outside min/max', async () => {
    render(<Controlled min="2026-06-01" max="2026-12-31" />);
    const input = screen.getByLabelText('Date');
    await userEvent.type(input, '01012026');
    expect(screen.getByTestId('out')).toBeEmptyDOMElement();
    await userEvent.clear(input);
    await userEvent.type(input, '01072026');
    expect(screen.getByTestId('out')).toHaveTextContent('2026-07-01');
  });

  it('picks a date from the calendar popup and closes it', async () => {
    render(<Controlled initial="2026-12-13" />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Open calendar' }));
    expect(screen.getByRole('dialog', { name: 'Open calendar' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /December 20, 2026/ }));
    expect(screen.getByLabelText('Date')).toHaveValue('20/12/2026');
    expect(screen.getByTestId('out')).toHaveTextContent('2026-12-20');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('closes the popup on Escape and on outside click', async () => {
    render(
      <div>
        <span>outside</span>
        <Controlled />
      </div>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Open calendar' }));
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Open calendar' }));
    await userEvent.click(screen.getByText('outside'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('follows external value changes', () => {
    const props = { label: 'Date', onChange: () => {}, calendarLabel: 'Open calendar', calendarProps };
    const { rerender } = render(<DateInput {...props} value="2026-01-01" />);
    rerender(<DateInput {...props} value="2026-02-02" />);
    expect(screen.getByLabelText('Date')).toHaveValue('02/02/2026');
  });
});
