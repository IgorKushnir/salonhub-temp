import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { LinkGrid } from './LinkGrid';

describe('LinkGrid', () => {
  it('lists the links in their order', () => {
    render(
      <LinkGrid
        links={[
          { key: 'kyiv', label: 'Kyiv', href: '/kyiv' },
          { key: 'lviv', label: 'Lviv', href: '/lviv' },
        ]}
      />,
    );
    expect(screen.getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual([
      '/kyiv',
      '/lviv',
    ]);
  });
});
