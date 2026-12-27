import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Rating } from './Rating';

describe('Rating', () => {
  it.each([
    [0, '0%'],
    [4.5, '90%'],
    [5, '100%'],
    [7, '100%'],
  ])('fills the stars up to %s', (value, width) => {
    render(<Rating value={value} label={`${value} of 5`} />);
    expect(screen.getByRole('img', { name: `${value} of 5` })).toBeVisible();
    expect(screen.getByTestId('filled')).toHaveStyle({ width });
  });
});
