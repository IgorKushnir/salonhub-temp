import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { NumberInput } from './NumberInput';

function Controlled({ initial = null as number | null, onValue = (() => {}) as (value: number | null) => void, ...rest }) {
  const [value, setValue] = useState<number | null>(initial);
  return (
    <>
      <NumberInput
        label="Price"
        value={value}
        onChange={(v) => {
          setValue(v);
          onValue(v);
        }}
        {...rest}
      />
      <output data-testid="out">{value === null ? 'null' : value}</output>
    </>
  );
}

describe('NumberInput', () => {
  it('accepts only digits and reports a number', async () => {
    const onValue = vi.fn();
    render(<Controlled onValue={onValue} />);
    await userEvent.type(screen.getByLabelText('Price'), '12ab3');
    expect(screen.getByLabelText('Price')).toHaveValue('123');
    expect(onValue).toHaveBeenLastCalledWith(123);
  });

  it('reports null when emptied', async () => {
    render(<Controlled initial={5} />);
    await userEvent.clear(screen.getByLabelText('Price'));
    expect(screen.getByTestId('out')).toHaveTextContent('null');
  });

  it('uses a numeric keyboard, decimal when decimals are allowed', () => {
    const { rerender } = render(<NumberInput label="A" value={null} onChange={() => {}} />);
    expect(screen.getByLabelText('A')).toHaveAttribute('inputmode', 'numeric');
    rerender(<NumberInput label="A" value={null} onChange={() => {}} decimals={2} />);
    expect(screen.getByLabelText('A')).toHaveAttribute('inputmode', 'decimal');
  });

  it('supports decimals while typing (comma too)', async () => {
    render(<Controlled decimals={2} />);
    const input = screen.getByLabelText('Price');
    await userEvent.type(input, '12,505');
    expect(input).toHaveValue('12.50');
    expect(screen.getByTestId('out')).toHaveTextContent('12.5');
  });

  it('keeps an in-progress "1." instead of rewriting it', async () => {
    render(<Controlled decimals={2} />);
    const input = screen.getByLabelText('Price');
    await userEvent.type(input, '1.');
    expect(input).toHaveValue('1.');
  });

  it('blocks a minus sign when min is not negative', async () => {
    render(<Controlled min={0} />);
    await userEvent.type(screen.getByLabelText('Price'), '-5');
    expect(screen.getByLabelText('Price')).toHaveValue('5');
  });

  it('allows a leading minus when negatives are possible', async () => {
    render(<Controlled />);
    await userEvent.type(screen.getByLabelText('Price'), '-5');
    expect(screen.getByLabelText('Price')).toHaveValue('-5');
    expect(screen.getByTestId('out')).toHaveTextContent('-5');
  });

  it('clamps to min and max on blur', async () => {
    render(<Controlled min={10} max={100} />);
    const input = screen.getByLabelText('Price');
    await userEvent.type(input, '500');
    await userEvent.tab();
    expect(input).toHaveValue('100');
    expect(screen.getByTestId('out')).toHaveTextContent('100');
    await userEvent.clear(input);
    await userEvent.type(input, '3');
    await userEvent.tab();
    expect(input).toHaveValue('10');
  });

  it('follows external value changes', () => {
    const { rerender } = render(<NumberInput label="Price" value={5} onChange={() => {}} />);
    rerender(<NumberInput label="Price" value={42} onChange={() => {}} />);
    expect(screen.getByLabelText('Price')).toHaveValue('42');
  });
});
