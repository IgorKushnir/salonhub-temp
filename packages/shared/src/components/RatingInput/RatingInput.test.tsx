import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { RatingInput, type RatingInputProps } from './RatingInput';

const starLabel = (stars: number) => `${stars} of 5`;

function Controlled({ onChange }: Pick<RatingInputProps, 'onChange'>) {
  const [value, setValue] = useState(0);
  return (
    <RatingInput
      label="Rating"
      starLabel={starLabel}
      value={value}
      onChange={(stars) => {
        setValue(stars);
        onChange(stars);
      }}
    />
  );
}

const star = (stars: number) => screen.getByRole('radio', { name: starLabel(stars) });

describe('RatingInput', () => {
  it('has five named stars and nothing chosen at first', () => {
    render(<Controlled onChange={vi.fn()} />);
    expect(screen.getByRole('radiogroup', { name: 'Rating' })).toBeVisible();
    expect(screen.getAllByRole('radio')).toHaveLength(5);
    expect(screen.queryByRole('radio', { checked: true })).not.toBeInTheDocument();
  });

  it('is chosen with the pointer and with arrow keys', async () => {
    const onChange = vi.fn();
    render(<Controlled onChange={onChange} />);
    await userEvent.click(star(3));
    expect(star(3)).toBeChecked();
    await userEvent.keyboard('{ArrowRight}');
    expect(star(4)).toBeChecked();
    await userEvent.keyboard('{ArrowLeft}{ArrowLeft}');
    expect(star(2)).toBeChecked();
    expect(onChange).toHaveBeenLastCalledWith(2);
  });

  it('announces an error', () => {
    render(
      <RatingInput
        label="Rating"
        starLabel={starLabel}
        value={0}
        onChange={vi.fn()}
        error="Choose a rating"
      />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Choose a rating');
    expect(screen.getByRole('radiogroup')).toHaveAttribute('aria-invalid', 'true');
  });
});
