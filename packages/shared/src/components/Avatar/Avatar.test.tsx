import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Avatar } from './Avatar';

describe('Avatar', () => {
  it.each([
    [' ірина Бойко', 'І'],
    ['Anna', 'A'],
    ['', ''],
  ])('shows the first letter of "%s"', (name, letter) => {
    const { container } = render(<Avatar name={name} />);
    expect(container.firstElementChild).toHaveTextContent(letter);
    expect(container.firstElementChild).toHaveAttribute('aria-hidden', 'true');
  });
});
