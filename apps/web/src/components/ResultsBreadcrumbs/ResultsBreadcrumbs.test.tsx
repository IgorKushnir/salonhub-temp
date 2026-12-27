import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderApp } from '@/test/render';
import { ResultsBreadcrumbs } from './ResultsBreadcrumbs';

vi.mock('@/i18n/navigation', () => import('@/test/navigation'));

const links = () =>
  screen.getAllByRole('link').map((link) => [link.textContent, link.getAttribute('href')]);
const nails = { slug: 'nails', name: 'Nails' };

describe('ResultsBreadcrumbs', () => {
  it('leads from a city page to the same list for all of Ukraine', () => {
    renderApp(<ResultsBreadcrumbs title="Nails in Kyiv" city="kyiv" category={nails} />);
    expect(links()).toEqual([
      ['Home', '/'],
      ['Nails', '/salons/nails'],
    ]);
    expect(screen.getByText('Nails in Kyiv')).toHaveAttribute('aria-current', 'page');
  });

  it('has only the home page above a list for all of Ukraine', () => {
    renderApp(<ResultsBreadcrumbs title="Nails in Ukraine" category={nails} />);
    expect(links()).toEqual([['Home', '/']]);
  });
});
