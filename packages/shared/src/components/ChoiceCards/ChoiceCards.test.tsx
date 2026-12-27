import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { ChoiceCards, type ChoiceCardsProps } from './ChoiceCards';

const options = [
  { value: 'a', title: 'Anna', text: ['Stylist', null, '800 UAH'], image: 'https://x.example/a' },
  { value: 'b', title: 'Olha' },
];
function Cards(props: Partial<ChoiceCardsProps>) {
  const [value, setValue] = useState<string | null>(null);
  return (
    <ChoiceCards label="Employee" options={options} value={value} onChange={setValue} {...props} />
  );
}

describe('ChoiceCards', () => {
  it('is a named group of radio buttons with descriptions', () => {
    const { container } = render(<Cards />);
    expect(screen.getByRole('radiogroup', { name: 'Employee' })).toBeVisible();
    expect(screen.getByRole('radio', { name: 'Anna' })).toHaveAccessibleDescription(
      /Stylist ?800 UAH/,
    );
    expect(screen.getByRole('radio', { name: 'Olha' })).not.toHaveAccessibleDescription();
    expect(container.querySelector('img')).toHaveAttribute('src', 'https://x.example/a');
    // The placeholder of the one without an image.
    expect(screen.getByText('O')).toBeVisible();
  });

  it('is used with a click or the keyboard', async () => {
    render(<Cards />);
    await userEvent.click(screen.getByText('Olha'));
    expect(screen.getByRole('radio', { name: 'Olha' })).toBeChecked();
    await userEvent.keyboard('{ArrowUp}');
    expect(screen.getByRole('radio', { name: 'Anna' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Olha' })).not.toBeChecked();
  });

  it('shows an error', () => {
    render(<Cards error="Choose one" />);
    expect(screen.getByRole('radiogroup')).toBeInvalid();
    expect(screen.getByRole('radiogroup')).toHaveAccessibleDescription('Choose one');
    expect(screen.getByRole('alert')).toHaveTextContent('Choose one');
  });

  it('marks the chosen card with a check', async () => {
    const { container } = render(<Cards />);
    expect(container.querySelector('svg')).not.toBeInTheDocument();
    await userEvent.click(screen.getByText('Olha'));
    expect(container.querySelectorAll('svg')).toHaveLength(1);
  });
});
