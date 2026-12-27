import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Banner } from './Banner';

describe('Banner', () => {
  it('shows the title as a heading, the text and the action', () => {
    render(
      <Banner title="Own a salon?" action={<a href="/new">Add</a>}>
        Clients will find you.
      </Banner>,
    );
    expect(screen.getByRole('heading', { level: 2, name: 'Own a salon?' })).toBeVisible();
    expect(screen.getByText('Clients will find you.')).toBeVisible();
    expect(screen.getByRole('link', { name: 'Add' })).toHaveAttribute('href', '/new');
  });
});
