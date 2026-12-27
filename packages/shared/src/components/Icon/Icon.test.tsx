import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Icon } from './Icon';

describe('Icon', () => {
  it('is hidden from screen readers and filled only on request', () => {
    const { container, rerender } = render(<Icon name="heart" />);
    const icon = container.querySelector('svg');
    expect(icon).toHaveAttribute('aria-hidden', 'true');
    expect(icon).toHaveAttribute('fill', 'none');
    rerender(<Icon name="heart" filled />);
    expect(container.querySelector('svg')).toHaveAttribute('fill', 'currentColor');
  });
});
