import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { RadioGroup, type RadioGroupProps } from './RadioGroup';

const options = [
  { value: 'SALON', label: 'Salon', description: 'Several specialists' },
  { value: 'MASTER', label: 'Solo master' },
];

function Example({ value: initial = null, ...props }: Partial<RadioGroupProps>) {
  const [value, setValue] = useState(initial);
  return <RadioGroup label="Type" options={options} value={value} onChange={setValue} {...props} />;
}

describe('RadioGroup', () => {
  it('starts without a choice and selects one option at a time', async () => {
    render(<Example />);
    expect(screen.getByRole('radiogroup', { name: 'Type' })).toBeInTheDocument();
    const [salon, master] = screen.getAllByRole('radio');
    expect(salon).not.toBeChecked();
    await userEvent.click(screen.getByText('Salon'));
    expect(salon).toBeChecked();
    await userEvent.click(master!);
    expect(salon).not.toBeChecked();
    expect(master).toBeChecked();
  });

  it('works with the arrow keys', async () => {
    render(<Example value="SALON" />);
    await userEvent.tab();
    await userEvent.keyboard('{ArrowDown}');
    expect(screen.getByRole('radio', { name: 'Solo master' })).toBeChecked();
  });

  it('describes an option', () => {
    render(<Example />);
    expect(screen.getByRole('radio', { name: 'Salon' })).toHaveAccessibleDescription(
      'Several specialists',
    );
  });

  it('shows a hint, or the error instead of it', () => {
    const { rerender } = render(<Example hint="Can be changed later" />);
    const group = screen.getByRole('radiogroup');
    expect(group).toHaveAccessibleDescription('Can be changed later');
    expect(group).not.toBeInvalid();
    rerender(<Example hint="Can be changed later" error="Choose a type" />);
    expect(screen.getByRole('alert')).toHaveTextContent('Choose a type');
    expect(group).toHaveAccessibleDescription('Choose a type');
    expect(group).toBeInvalid();
  });
});
