import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Divider } from './Divider';

describe('Divider', () => {
  it('draws a line on both sides of the text', () => {
    render(<Divider>or</Divider>);
    expect(screen.getByText('or').querySelectorAll('span')).toHaveLength(2);
  });

  it('is one line without text', () => {
    const { container } = render(<Divider />);
    expect(container.querySelectorAll('span')).toHaveLength(1);
  });
});
