import type { AdminBusinessDetails } from '@salonhub/shared';
import { ApiError } from '@salonhub/shared/api';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderApp } from '@/test/render';
import { findToast } from '@/test/toasts';
import { AdminBusiness } from './AdminBusiness';

vi.mock('@/i18n/navigation', () => import('@/test/navigation'));

const id = '7c3e5a79-1f2d-4e4a-8b63-8d9c0e1f2a3b';
const url = `/admin/businesses/${id}`;
const node = (key: string, en: string, ua: string) => ({ id: key, name: { en, ua } });
const nails = node('c1', 'Nail services', 'Нігтьовий сервіс');
const procedure: AdminBusinessDetails['procedures'][number] = {
  id: 'p1',
  name: 'Gel manicure',
  category: nails,
  group: node('g1', 'Manicure', 'Манікюр'),
  duration_min: 90,
  price: 80000,
  price_type: 'FROM',
  status: 'ACTIVE',
  online_booking: true,
  employee_ids: ['e1'],
};
const employee: AdminBusinessDetails['employees'][number] = {
  id: 'e1',
  first_name: 'Olha',
  last_name: 'Bila',
  position: 'Nail artist',
  role: 'EMPLOYEE',
  is_active: true,
  bookable: true,
};
const details: AdminBusinessDetails = {
  id,
  slug: 'nails-by-anna',
  name: 'Nails by Anna',
  type: 'SALON',
  category: nails.name,
  description: 'We do nails',
  phones: [{ number: '+380441112233', label: 'Desk' }],
  social_links: { instagram: 'https://instagram.com/anna' },
  currency: 'UAH',
  timezone: 'Europe/Kyiv',
  status: 'PENDING_REVIEW',
  submitted_at: '2026-01-05T08:00:00.000Z',
  updated_at: '2026-01-05T09:00:00.000Z',
  owner: { first_name: 'Anna', last_name: 'Koval' },
  location: {
    address: 'Main 1',
    directions_note: null,
    geo: { lng: 30.5, lat: 50.4 },
    city: { en: 'Kyiv', ua: 'Київ' },
    district: null,
  },
  working_hours: [{ weekday: 1, opens_at: '09:00', closes_at: '19:00', is_closed: false }],
  procedures: [
    procedure,
    { ...procedure, id: 'p2', name: 'Old one', status: 'INACTIVE', employee_ids: [] },
  ],
  employees: [
    employee,
    { ...employee, id: 'e2', first_name: 'Iryna', is_active: false, bookable: false },
  ],
  decisions: [
    {
      action: 'REJECT',
      reason: 'No address',
      created_at: '2026-01-02T08:00:00.000Z',
      admin: { first_name: 'Petro', last_name: 'Admin' },
    },
  ],
  missing_for_review: [],
};
const published: AdminBusinessDetails = { ...details, status: 'PUBLISHED' };
const refused = (code: string, status = 409) => new ApiError('x', { status, code });

const open = async (current = details, locale: 'en' | 'ua' = 'en') => {
  const app = renderApp(
    <AdminBusiness business_id={id} />,
    ({ get }) => get.mockResolvedValue(current),
    locale,
  );
  await screen.findByRole('heading', { level: 1 });
  return app;
};
const section = (name: string) => screen.getByRole('region', { name });
const press = (name: string) => userEvent.click(screen.getByRole('button', { name }));
const inDialog = async (name: string) =>
  userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name }));
const reason = () => screen.getByLabelText('What has to change');

describe('AdminBusiness', () => {
  it('shows the business in sections', async () => {
    await open();
    expect(screen.getByText('Waiting for approval')).toBeVisible();
    const info = section('Business');
    for (const text of ['nails-by-anna', 'We do nails', '+380441112233 (Desk)', 'Anna Koval']) {
      expect(info).toHaveTextContent(text);
    }
    expect(section('Location')).toHaveTextContent('Main 1');
    expect(within(section('Location')).getByRole('link')).toHaveAttribute(
      'href',
      expect.stringContaining('mlat=50.4&mlon=30.5'),
    );
    const hours = section('Working hours');
    expect(hours).toHaveTextContent('Monday09:00–19:00');
    expect(within(hours).getAllByText('Closed')).toHaveLength(6);
    const procedures = section('Procedures');
    expect(within(procedures).getByRole('heading', { level: 3 })).toHaveTextContent(
      'Nail services · Manicure',
    );
    expect(procedures).toHaveTextContent('1 hour 30 min · from');
    expect(procedures).toHaveTextContent('Performed by: Olha Bila');
    expect(within(procedures).getAllByText('Inactive')).toHaveLength(1);
    expect(section('Employees')).toHaveTextContent('Nail artist · Employee');
    expect(within(section('Employees')).getByText('Not bookable')).toBeVisible();
    expect(section('Earlier decisions')).toHaveTextContent('Petro Admin');
    expect(section('Earlier decisions')).toHaveTextContent('Reason: No address');
  });

  it('uses the language of the page', async () => {
    await open(details, 'ua');
    expect(section('Послуги')).toHaveTextContent('Нігтьовий сервіс · Манікюр');
    expect(section('Розташування')).toHaveTextContent('Київ');
  });

  it('opens links of the owner without passing the address of this page', async () => {
    await open();
    const link = screen.getByRole('link', { name: 'https://instagram.com/anna' });
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer nofollow');
  });

  it('approves after a confirmation', async () => {
    const { api } = await open();
    api.post.mockResolvedValue(published);
    await press('Approve');
    expect(screen.getByRole('dialog')).toHaveTextContent('Nails by Anna');
    expect(api.post).not.toHaveBeenCalled();
    await inDialog('Approve');
    expect(await findToast('success')).toHaveTextContent('The business is approved');
    expect(api.post).toHaveBeenCalledExactlyOnceWith(`${url}/decision`, {
      action: 'APPROVE',
      updated_at: details.updated_at,
    });
    expect(screen.getByText('Approved')).toBeVisible();
    expect(screen.queryByRole('button', { name: /Approve|Reject/ })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Businesses waiting for approval' })).toHaveAttribute(
      'href',
      '/admin',
    );
  });

  it('rejects only with a reason, which the owner will read', async () => {
    const { api } = await open();
    api.post.mockResolvedValue({ ...details, status: 'REJECTED' });
    await press('Reject');
    expect(screen.getByRole('dialog')).toHaveTextContent('The owner will read this text');
    await userEvent.type(reason(), '  ');
    await inDialog('Reject');
    expect(await screen.findByText('Write the reason')).toBeVisible();
    expect(api.post).not.toHaveBeenCalled();
    await userEvent.type(reason(), 'No photo');
    await inDialog('Reject');
    expect(await findToast('success')).toHaveTextContent('The business is rejected');
    expect(api.post).toHaveBeenCalledExactlyOnceWith(`${url}/decision`, {
      action: 'REJECT',
      reason: 'No photo',
      updated_at: details.updated_at,
    });
  });

  it('shows the new version after BUSINESS_CHANGED and keeps the typed reason', async () => {
    const { api } = await open();
    const newer = { ...details, description: 'Swapped', updated_at: '2026-01-05T10:00:00.000Z' };
    api.post.mockRejectedValueOnce(refused('BUSINESS_CHANGED'));
    api.get.mockResolvedValue(newer);
    await press('Reject');
    await userEvent.type(reason(), 'No photo');
    await inDialog('Reject');
    expect(await findToast('error')).toHaveTextContent('The business was changed');
    // Nothing is left in the page itself.
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(await screen.findByText('Swapped')).toBeVisible();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Reject' })).toBeEnabled());
    await press('Reject');
    expect(reason()).toHaveValue('No photo');
    api.post.mockResolvedValue({ ...newer, status: 'REJECTED' });
    await inDialog('Reject');
    await findToast('success');
    expect(api.post.mock.lastCall![1]).toMatchObject({ updated_at: newer.updated_at });
  });

  it('shows the result when another admin was faster', async () => {
    const { api } = await open();
    api.post.mockRejectedValue(refused('ILLEGAL_STATUS_TRANSITION'));
    api.get.mockResolvedValue(published);
    await press('Approve');
    await inDialog('Approve');
    expect(await findToast('error')).toHaveTextContent('status has changed');
    // Nothing is left in the page itself.
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument(),
    );
    expect(screen.getByText('Approved')).toBeVisible();
  });

  it('cannot approve an incomplete business, but can reject it', async () => {
    await open({ ...details, missing_for_review: ['active_procedure'] });
    expect(section('Decision')).toHaveTextContent('At least one active procedure');
    expect(screen.getByRole('button', { name: 'Approve' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Reject' })).toBeEnabled();
  });

  it('offers no decision about a business that does not wait', async () => {
    await open(published);
    expect(section('Earlier decisions')).toBeVisible();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('says that an unknown business was not found', async () => {
    renderApp(<AdminBusiness business_id={id} />, ({ get }) =>
      get.mockRejectedValue(refused('NOT_FOUND', 404)),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent('This business was not found');
    expect(screen.getByRole('link')).toHaveAttribute('href', '/admin');
  });
});
