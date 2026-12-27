import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PageHeader } from './PageHeader';

describe('PageHeader', () => {
  it('shows the title as the heading of the page, with what surrounds it', () => {
    render(
      <PageHeader
        title="Clients"
        description="Everybody who visited"
        back={<a href="/">Home</a>}
        actions={<button type="button">Add</button>}
      />,
    );
    expect(screen.getByRole('heading', { level: 1, name: 'Clients' })).toBeInTheDocument();
    expect(screen.getByText('Everybody who visited')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Home' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add' })).toBeInTheDocument();
  });
});
