import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Badge } from './Badge';

describe('Badge', () => {
  it('shows its text in the color of the tone', () => {
    render(<Badge tone="success">Scheduled</Badge>);
    expect(screen.getByText('Scheduled')).toHaveClass('bg-success-50', 'text-success-700');
  });

  it('is neutral by default', () => {
    render(<Badge>Cancelled</Badge>);
    expect(screen.getByText('Cancelled')).toHaveClass('bg-surface-muted');
  });
});
