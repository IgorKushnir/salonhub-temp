import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PageActions } from '@/components/PageSlots';
import { PrivatePage } from './PrivatePage';

describe('PrivatePage', () => {
  it('shows the actions of the content in its header', () => {
    render(
      <PrivatePage title="Clients">
        <PageActions>
          <button type="button">Add</button>
        </PageActions>
      </PrivatePage>,
    );
    expect(screen.getByRole('heading', { name: 'Clients' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add' }).closest('header')).not.toBeNull();
  });
});
