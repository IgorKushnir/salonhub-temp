import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { Textarea } from './Textarea';

function Controlled(props: Partial<React.ComponentProps<typeof Textarea>>) {
  const [value, setValue] = useState('');
  return <Textarea label="Comment" value={value} onChange={(e) => setValue(e.target.value)} {...props} />;
}

describe('Textarea', () => {
  it('links the label and accepts text', async () => {
    render(<Controlled />);
    const area = screen.getByLabelText('Comment');
    await userEvent.type(area, 'Hello');
    expect(area).toHaveValue('Hello');
  });

  it('shows a live n / max counter and enforces the limit', async () => {
    render(<Controlled maxLength={5} />);
    expect(screen.getByText('0 / 5')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Comment'), 'abcdefgh');
    expect(screen.getByLabelText('Comment')).toHaveValue('abcde');
    expect(screen.getByText('5 / 5')).toBeInTheDocument();
  });

  it('has no counter without maxLength', () => {
    render(<Controlled />);
    expect(screen.queryByText(/\//)).not.toBeInTheDocument();
  });

  it('shows errors and hints like Input', () => {
    const { rerender } = render(<Controlled hint="Visible to your team" />);
    expect(screen.getByLabelText('Comment')).toHaveAccessibleDescription('Visible to your team');
    rerender(<Controlled error="Too long" />);
    expect(screen.getByRole('alert')).toHaveTextContent('Too long');
    expect(screen.getByLabelText('Comment')).toBeInvalid();
  });

  it('can be disabled', () => {
    render(<Controlled disabled />);
    expect(screen.getByLabelText('Comment')).toBeDisabled();
  });
});
