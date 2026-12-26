import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { PhoneInput } from './PhoneInput';

function Controlled({ initial = '' }) {
  const [value, setValue] = useState(initial);
  return (
    <>
      <PhoneInput label="Phone" value={value} onChange={setValue} />
      <output data-testid="out">{value}</output>
    </>
  );
}

describe('PhoneInput', () => {
  it('shows the mask as placeholder and uses a tel keyboard', () => {
    render(<Controlled />);
    const input = screen.getByLabelText('Phone');
    expect(input).toHaveAttribute('placeholder', '+38 (___) ___ __ __');
    expect(input).toHaveAttribute('type', 'tel');
  });

  it('shows a stored foreign number without the mask', () => {
    render(<Controlled initial="+48123456789" />);
    expect(screen.getByLabelText('Phone')).toHaveValue('+48123456789');
  });

  it('formats while typing and reports an unformatted value', async () => {
    render(<Controlled />);
    const input = screen.getByLabelText('Phone');
    await userEvent.type(input, '0671234567');
    expect(input).toHaveValue('+38 (067) 123 45 67');
    expect(screen.getByTestId('out')).toHaveTextContent('+380671234567');
  });

  it('formats progressively', async () => {
    render(<Controlled />);
    const input = screen.getByLabelText('Phone');
    await userEvent.type(input, '0671');
    expect(input).toHaveValue('+38 (067) 1');
  });

  it('ignores letters and extra digits', async () => {
    render(<Controlled />);
    const input = screen.getByLabelText('Phone');
    await userEvent.type(input, 'a0b67123456789999');
    expect(screen.getByTestId('out')).toHaveTextContent('+380671234567');
  });

  it('handles backspace through the formatting', async () => {
    render(<Controlled />);
    const input = screen.getByLabelText('Phone');
    await userEvent.type(input, '0671');
    await userEvent.keyboard('{Backspace}');
    expect(input).toHaveValue('+38 (067');
    await userEvent.keyboard('{Backspace}');
    expect(input).toHaveValue('+38 (06');
  });

  it('accepts a pasted international number', async () => {
    render(<Controlled />);
    await userEvent.click(screen.getByLabelText('Phone'));
    await userEvent.paste('+380671234567');
    expect(screen.getByLabelText('Phone')).toHaveValue('+38 (067) 123 45 67');
  });

  it('formats an initial value and clears to an empty string', async () => {
    render(<Controlled initial="+380501112233" />);
    const input = screen.getByLabelText('Phone');
    expect(input).toHaveValue('+38 (050) 111 22 33');
    await userEvent.clear(input);
    expect(screen.getByTestId('out')).toBeEmptyDOMElement();
    expect(input).toHaveValue('');
  });
});
