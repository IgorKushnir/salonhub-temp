import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { EmptyState } from './EmptyState';

describe('EmptyState', () => {
  it('says that there is nothing and offers what to do', () => {
    render(<EmptyState actions={<button type="button">Add</button>}>No clients</EmptyState>);
    expect(screen.getByRole('note')).toHaveTextContent('No clients');
    expect(screen.getByRole('button', { name: 'Add' })).toBeInTheDocument();
  });
});
