import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { Input } from './Input';

function Controlled(props: Partial<React.ComponentProps<typeof Input>>) {
  const [value, setValue] = useState('');
  return <Input label="Name" value={value} onChange={(e) => setValue(e.target.value)} {...props} />;
}

describe('Input', () => {
  it('links the label to the input and supports typing', async () => {
    render(<Controlled />);
    const input = screen.getByLabelText('Name');
    await userEvent.type(input, 'Anna');
    expect(input).toHaveValue('Anna');
  });

  it('is 48px tall with token styling', () => {
    render(<Controlled />);
    expect(screen.getByLabelText('Name').parentElement).toHaveClass(
      'h-12',
      'rounded-lg',
      'border-border',
    );
  });

  it('shows a hint and ties it to the input', () => {
    render(<Controlled hint="As in your passport" />);
    expect(screen.getByText('As in your passport')).toBeInTheDocument();
    expect(screen.getByLabelText('Name')).toHaveAccessibleDescription('As in your passport');
  });

  it('shows an error instead of the hint and marks the input invalid', () => {
    render(<Controlled hint="Hint" error="Required" />);
    expect(screen.getByRole('alert')).toHaveTextContent('Required');
    expect(screen.queryByText('Hint')).not.toBeInTheDocument();
    const input = screen.getByLabelText('Name');
    expect(input).toBeInvalid();
    expect(input).toHaveAccessibleDescription('Required');
    expect(input.parentElement).toHaveClass('border-danger');
  });

  it('renders adornments', () => {
    render(
      <Controlled
        startAdornment={<i data-testid="start" />}
        endAdornment={<i data-testid="end" />}
      />,
    );
    expect(screen.getByTestId('start')).toBeInTheDocument();
    expect(screen.getByTestId('end')).toBeInTheDocument();
  });

  it('can be disabled', async () => {
    render(<Controlled disabled />);
    const input = screen.getByLabelText('Name');
    expect(input).toBeDisabled();
    expect(input.parentElement).toHaveClass('bg-surface-muted');
  });

  it('works without a label', () => {
    render(<Input aria-label="Search" value="" onChange={() => {}} placeholder="Search" />);
    expect(screen.getByRole('textbox', { name: 'Search' })).toBeInTheDocument();
  });

  it('is taller in the large size', () => {
    render(<Input aria-label="Search" controlSize="l" value="" onChange={() => {}} />);
    expect(screen.getByRole('textbox').parentElement).toHaveClass('h-14');
  });
});
