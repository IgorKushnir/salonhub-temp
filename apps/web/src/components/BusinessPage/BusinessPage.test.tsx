import type { PublicBusinessDetails } from '@salonhub/shared';
import { screen, within } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearTokens } from '@/lib/api';
import { image, minimalBusiness, reviewPage, services, uuid } from '@/test/market';
import { appTree, renderApp } from '@/test/render';
import { BusinessPage } from './BusinessPage';

vi.mock('@/i18n/navigation', () => import('@/test/navigation'));

const full: PublicBusinessDetails = {
  ...minimalBusiness,
  description: 'We love nails.\nCome in.',
  rating_avg: 4.8,
  reviews_count: 14,
  phones: [{ number: '+380501234567', label: 'Reception' }, { number: '+380671234567' }],
  social_links: { instagram: 'https://instagram.com/anna' },
  location: {
    ...minimalBusiness.location,
    directions_note: 'Second floor',
    district: { slug: 'pecherskyi', name: { en: 'Pecherskyi', ua: 'Печерський' } },
  },
  images: [image(1, 'LOGO'), image(2, 'COVER'), image(3)],
  procedures: services(14),
  employees: [
    {
      id: uuid(700),
      first_name: 'Olha',
      last_name: 'Bondar',
      position: 'Nail artist',
      avatar: null,
    },
  ],
};
const page = (business: PublicBusinessDetails) => (
  <BusinessPage
    business={business}
    reviews={{
      pages: [reviewPage(1, Math.min(business.reviews_count, 10), business.reviews_count)],
      pageParams: [1],
    }}
    url="https://salonhub.example/en/business/anna"
  />
);
const headings = () => screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
const href = (name: string) => screen.getByRole('link', { name }).getAttribute('href');

describe('BusinessPage', () => {
  beforeEach(() => {
    clearTokens();
    vi.stubEnv('NEXT_PUBLIC_MEDIA_URL', 'https://media.example');
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        observe() {}
        disconnect() {}
      },
    );
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('shows everything about the business in its order', () => {
    renderApp(page(full));
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Nails by Anna');
    const main = screen.getByRole('main');
    for (const text of ['Salon', 'Nails', 'Main 1, Pecherskyi, Kyiv', '4.8 (14 reviews)']) {
      expect(main).toHaveTextContent(text);
    }
    expect(headings()).toEqual([
      'Services',
      'About',
      'Team',
      'Reviews',
      'Location',
      'Contacts',
      'Working hours',
    ]);
    const team = within(screen.getByRole('region', { name: 'Team' }));
    expect(team.getByText('Olha Bondar')).toBeVisible();
    expect(team.getByText('Nail artist')).toBeVisible();
    // The logo is not one of the photos.
    expect(screen.getAllByRole('button', { name: /Enlarge photo/ })).toHaveLength(2);
    expect(main.querySelector('header img')).toHaveAttribute('src', 'https://media.example/1.webp');
  });

  it('does not show the placeholder of a last name that is not known', () => {
    const [olha] = full.employees;
    renderApp(page({ ...full, employees: [{ ...olha!, last_name: '-' }] }));
    const team = within(screen.getByRole('region', { name: 'Team' }));
    expect(team.getByText('Olha')).toBeVisible();
  });

  it('leaves out what a minimal business does not have', () => {
    renderApp(page(minimalBusiness));
    expect(headings()).toEqual(['Services', 'Location', 'Working hours']);
    const main = screen.getByRole('main');
    expect(main).not.toHaveTextContent(/null|undefined|NaN/);
    expect(screen.getAllByText('N').length).toBeGreaterThanOrEqual(2);
  });

  it('has no services section when the last one is gone', () => {
    renderApp(page({ ...minimalBusiness, procedures: [] }));
    expect(headings()).toEqual(['Location', 'Working hours']);
  });

  it('has contacts that can be used', () => {
    renderApp(page(full));
    expect(href('+380501234567')).toBe('tel:+380501234567');
    expect(screen.getByText(/Reception/)).toBeVisible();
    const instagram = screen.getByRole('link', { name: 'Instagram' });
    expect(instagram).toHaveAttribute('href', 'https://instagram.com/anna');
    expect(instagram).toHaveAttribute('rel', 'nofollow noopener noreferrer');
  });

  it('has the address and directions without the map', () => {
    renderApp(page(full));
    const location = within(screen.getByRole('region', { name: 'Location' }));
    expect(location.getByText('Main 1, Pecherskyi, Kyiv')).toBeVisible();
    expect(location.getByText('Second floor')).toBeVisible();
    expect(href('Get directions')).toBe(
      'https://www.google.com/maps/dir/?api=1&destination=50.45,30.5',
    );
  });

  it('is complete in the HTML of the server, without the state of the heart', () => {
    const html = document.createElement('div');
    html.innerHTML = renderToString(appTree(page(full), 'ua'));
    for (let number = 1; number <= 14; number++) {
      expect(html).toHaveTextContent(`Service ${number}`);
    }
    for (const text of ['We love nails.', 'Olha Bondar', 'Review 10', 'Печерський', 'Понеділок']) {
      expect(html).toHaveTextContent(text);
    }
    expect(html.querySelector('[aria-pressed="true"]')).toBeNull();
  });
});
