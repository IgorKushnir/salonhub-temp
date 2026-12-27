import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { categories } from '@/test/market';
import { renderApp } from '@/test/render';
import { SiteFooter } from './SiteFooter';

vi.mock('@/i18n/navigation', () => import('@/test/navigation'));

const links = () =>
  screen.getAllByRole('link').map((link) => [link.textContent, link.getAttribute('href')]);

describe('SiteFooter', () => {
  it('links to all businesses, the categories and the form for owners', () => {
    renderApp(<SiteFooter categories={categories} />);
    expect(links()).toEqual([
      ['All businesses', '/salons'],
      ['Nails', '/salons/nails'],
      ['Massage', '/salons/massage'],
      ['Add a business', '/businesses/new'],
    ]);
  });

  it('works without categories', () => {
    renderApp(<SiteFooter categories={[]} />);
    expect(links()).toHaveLength(2);
  });
});
