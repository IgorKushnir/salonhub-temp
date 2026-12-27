import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { OtpInput } from './OtpInput';

function Controlled({ error }: { error?: string }) {
  const [value, setValue] = useState('');
  return <OtpInput label="Code" value={value} onChange={setValue} error={error} />;
}
const boxes = () => screen.getAllByTestId('otp-box').map((box) => box.textContent);

describe('OtpInput', () => {
  it('accepts six typed digits and nothing else', async () => {
    render(<Controlled />);
    await userEvent.type(screen.getByLabelText('Code'), '12a3 4567');
    expect(boxes()).toEqual(['1', '2', '3', '4', '5', '6']);
  });

  it('takes the focus when a step asks for it', () => {
    render(<OtpInput label="Code" value="" onChange={() => {}} autoFocus />);
    expect(screen.getByLabelText('Code')).toHaveFocus();
  });

  it('fills every box from a pasted code', async () => {
    render(<Controlled />);
    await userEvent.click(screen.getByLabelText('Code'));
    await userEvent.paste('123 456');
    expect(boxes()).toEqual(['1', '2', '3', '4', '5', '6']);
  });

  it('deletes with backspace', async () => {
    render(<Controlled />);
    await userEvent.type(screen.getByLabelText('Code'), '12{Backspace}');
    expect(boxes()).toEqual(['1', '', '', '', '', '']);
  });

  it('ties the error to the field', () => {
    render(<Controlled error="Enter 6 digits" />);
    expect(screen.getByLabelText('Code')).toBeInvalid();
    expect(screen.getByLabelText('Code')).toHaveAccessibleDescription('Enter 6 digits');
  });
});
