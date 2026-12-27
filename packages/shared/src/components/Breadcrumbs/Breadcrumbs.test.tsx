import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Breadcrumbs } from './Breadcrumbs';

describe('Breadcrumbs', () => {
  it('links to the levels above and marks the current page', () => {
    render(<Breadcrumbs label="Path" items={[{ label: 'Home', href: '/' }, { label: 'Nails' }]} />);
    expect(screen.getByRole('navigation', { name: 'Path' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/');
    expect(screen.getByText('Nails')).toHaveAttribute('aria-current', 'page');
    expect(screen.getAllByRole('link')).toHaveLength(1);
  });
});
