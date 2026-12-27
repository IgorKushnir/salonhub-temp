import type { AddressSuggestion, CityWithDistricts, Location } from '@salonhub/shared';
import { ApiError } from '@salonhub/shared/api';
import type { MapPickerProps } from '@salonhub/shared/components';
import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { storeTokens } from '@/lib/api';
import { answer, answers, business } from '@/test/business';
import { authResult, renderApp } from '@/test/render';
import { findToast } from '@/test/toasts';
import { BusinessLocation } from './BusinessLocation';

vi.mock('@/i18n/navigation', () => import('@/test/navigation'));

/** `MapPicker` has tests of its own with the real map; here only what it is given matters. */
let map: MapPickerProps;
vi.mock('@salonhub/shared/components', async (original) => ({
  ...(await original<object>()),
  MapPicker: (props: MapPickerProps) => {
    map = props;
    return props.error ? <p role="alert">{props.error}</p> : null;
  },
}));

beforeEach(() => {
  vi.clearAllMocks();
  storeTokens(authResult.tokens);
});

const id = (digit: number) => `1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5${digit}`;
const city = (digit: number, name: string, values = {}): CityWithDistricts => ({
  id: id(digit),
  slug: name.toLowerCase(),
  name: { en: name, ua: name },
  is_active: true,
  katottg_code: null,
  region: { en: `${name} region`, ua: 'Область' },
  center: { lng: 30 + digit, lat: 50 },
  population: null,
  districts: [],
  ...values,
});
const district = { id: id(9), city_id: id(1), slug: 'podil', name: { en: 'Podil', ua: 'Поділ' } };
const kyiv = city(1, 'Kyiv', { districts: [district] });
const brovary = city(2, 'Brovary');
const lost = city(3, 'Lost', { center: null });
const cities = {
  '/cities': [kyiv, brovary, lost],
  [`/cities/${kyiv.id}`]: kyiv,
  [`/cities/${brovary.id}`]: brovary,
  [`/cities/${lost.id}`]: lost,
  [`/cities/${kyiv.id}/addresses`]: [],
  [`/cities/${brovary.id}/addresses`]: [],
};
const saved: Location = {
  id: id(5),
  business_id: business.id,
  address: 'Main 1',
  city_id: kyiv.id,
  geo: { lng: 30.52, lat: 50.45 },
  place_id: null,
  district_id: district.id,
  directions_note: 'Second floor',
};
const house: AddressSuggestion = {
  address: 'вулиця Хрещатик, 22',
  geo: { lng: 30.523, lat: 50.449 },
  is_exact: true,
};
const street = { ...house, address: 'вулиця Хрещатик', is_exact: false };

const open = async (location: Location | null = null, extra: Record<string, unknown> = {}) => {
  const app = renderApp(<BusinessLocation business_id={business.id} />, ({ get }) =>
    answer(get, { ...answers({ ...business, location }), ...cities, ...extra }),
  );
  await screen.findByRole('button', { name: 'Save' });
  return app;
};
const press = (name: string | RegExp) => userEvent.click(screen.getByRole('button', { name }));
const choose = async (name: string) => {
  await press(/^City or town/);
  await userEvent.click(await screen.findByRole('option', { name: new RegExp(`^${name}`) }));
  await screen.findByRole('button', { name: `City or town: ${name}` });
};
const address = () => screen.getByRole('combobox', { name: 'Address' });
const suggest = (...found: AddressSuggestion[]) => ({
  [`/cities/${kyiv.id}/addresses`]: found,
});
const searches = (get: ReturnType<typeof vi.fn>, path: string) =>
  get.mock.calls
    .filter(([url]) => url === path)
    .map(([, config]) => (config as { params: { search: string } }).params.search);

describe('BusinessLocation', () => {
  it('saves a new location', async () => {
    const { api } = await open();
    api.put.mockResolvedValue(saved);
    await choose('Kyiv');
    expect(map.view).toEqual({ center: kyiv.center, zoom: 12 });
    await press('District');
    await userEvent.click(screen.getByRole('option', { name: 'Podil' }));
    await userEvent.type(address(), 'Main 1');
    await waitFor(() => expect(address()).toHaveAccessibleDescription(/by hand/));
    act(() => map.onChange(saved.geo));
    await userEvent.type(screen.getByLabelText('How to find you'), 'Second floor');
    await press('Save');
    expect(await screen.findByText('Changes saved')).toBeVisible();
    expect(api.put).toHaveBeenCalledWith(`/businesses/${business.id}/location`, {
      city_id: kyiv.id,
      district_id: district.id,
      address: 'Main 1',
      geo: saved.geo,
      directions_note: 'Second floor',
    });
  });

  it('shows the saved location', async () => {
    const { api } = await open(saved);
    expect(await screen.findByRole('button', { name: 'City or town: Kyiv' })).toBeVisible();
    expect(await screen.findByRole('button', { name: 'District' })).toHaveTextContent('Podil');
    expect(address()).toHaveValue('Main 1');
    expect(map.value).toEqual(saved.geo);
    expect(map.view).toEqual({ center: saved.geo, zoom: 17 });
    expect(searches(api.get, `/cities/${kyiv.id}/addresses`)).toEqual([]);
  });

  it('asks for the point and sends nothing', async () => {
    const { api } = await open();
    await choose('Brovary');
    await userEvent.type(address(), 'Main 1');
    await press('Save');
    expect(await screen.findByRole('alert')).toHaveTextContent('Place the point on the map');
    expect(api.put).not.toHaveBeenCalled();
    act(() => map.onChange(saved.geo));
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
  });

  it('clears the district, address and point with another city', async () => {
    const { api } = await open(saved);
    await screen.findByRole('button', { name: 'City or town: Kyiv' });
    await choose('Brovary');
    expect(address()).toHaveValue('');
    expect(map.value).toBeNull();
    expect(map.view).toEqual({ center: brovary.center, zoom: 12 });
    // Brovary has no districts.
    expect(screen.queryByRole('button', { name: 'District' })).not.toBeInTheDocument();
    await userEvent.type(address(), 'Main 2');
    act(() => map.onChange(saved.geo));
    api.put.mockResolvedValue(saved);
    await press('Save');
    await waitFor(() => expect(api.put).toHaveBeenCalled());
    expect(api.put.mock.calls[0]![1]).toMatchObject({ city_id: brovary.id, district_id: null });
  });

  it('keeps everything when the same city is chosen again', async () => {
    await open(saved);
    await screen.findByRole('button', { name: 'City or town: Kyiv' });
    await choose('Kyiv');
    expect(address()).toHaveValue('Main 1');
    expect(map.value).toEqual(saved.geo);
  });

  it('shows the whole country for a town without a center', async () => {
    await open(saved);
    await choose('Lost');
    expect(map.view).toBeNull();
    act(() => map.onChange(saved.geo));
    await waitFor(() => expect(map.value).toEqual(saved.geo));
  });

  it('keeps what was typed while saving', async () => {
    const { api } = await open(saved);
    let finish: (location: Location) => void = () => {};
    api.put.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    await press('Save');
    await waitFor(() => expect(api.put).toHaveBeenCalled());
    await userEvent.type(screen.getByLabelText('How to find you'), ', left');
    await act(async () => finish(saved));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled());
    expect(screen.getByLabelText('How to find you')).toHaveValue('Second floor, left');
    expect(await findToast('success')).toHaveTextContent('Changes saved');
  });

  it('says that the saved city did not load, and loads it again', async () => {
    const { api } = await open(saved, {
      '/cities': [brovary],
      [`/cities/${kyiv.id}`]: new ApiError('x', { status: 500 }),
    });
    expect(await screen.findByText('Could not load the data', {}, { timeout: 3000 })).toBeVisible();
    expect(screen.getByRole('button', { name: 'City or town' })).not.toHaveTextContent('Choose');
    answer(api.get, { ...answers({ ...business, location: saved }), ...cities });
    await press('Try again');
    expect(await screen.findByRole('button', { name: 'City or town: Kyiv' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'District' })).toHaveTextContent('Podil');
    expect(screen.queryByText('Could not load the data')).not.toBeInTheDocument();
  });

  it('moves to the first error after a refused save', async () => {
    await open();
    await press('Save');
    await waitFor(() => expect(screen.getByRole('button', { name: 'City or town' })).toHaveFocus());
  });

  it('keeps the values when saving fails', async () => {
    const { api } = await open(saved);
    api.put.mockRejectedValue(new ApiError('x', { status: 422, code: 'CITY_NOT_AVAILABLE' }));
    await press('Save');
    expect(await findToast('error')).toHaveTextContent('no longer available');
    // Nothing is left in the page itself.
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(address()).toHaveValue('Main 1');
  });
});

describe('city search', () => {
  it('sends one request for a quickly typed name and shows the regions', async () => {
    const { api } = await open();
    await press('City or town');
    await userEvent.type(screen.getByRole('searchbox'), 'Brova');
    expect(screen.getByText('Searching…')).toBeVisible();
    expect(await screen.findByRole('option', { name: 'Brovary Brovary region' })).toBeVisible();
    expect(searches(api.get, '/cities')).toEqual(['', 'Brova']);
  });

  it('never replaces a newer answer with an older one', async () => {
    const { api } = await open();
    const replies: Record<string, (found: object[]) => void> = {};
    api.get.mockImplementation(
      (_: string, { params }: { params: { search: string } }) =>
        new Promise((resolve) => (replies[params.search] = resolve)),
    );
    await press('City or town');
    const field = screen.getByRole('searchbox');
    await userEvent.type(field, 'Br');
    await waitFor(() => expect(replies).toHaveProperty('Br'));
    await userEvent.type(field, 'ov');
    await waitFor(() => expect(replies).toHaveProperty('Brov'));
    act(() => replies.Brov!([brovary]));
    expect(await screen.findByRole('option', { name: /^Brovary/ })).toBeVisible();
    await act(async () => {
      replies.Br!([lost]);
      await Promise.resolve();
    });
    expect(screen.getAllByRole('option')).toHaveLength(1);
    expect(screen.getByRole('option', { name: /^Brovary/ })).toBeVisible();
  });

  it('explains that villages are not supported', async () => {
    await open(null, { '/cities': [] });
    await press('City or town');
    expect(await screen.findByText(/villages are not supported yet/)).toBeVisible();
  });

  it('says when the search does not work', async () => {
    await open(null, { '/cities': new ApiError('Network Error') });
    await press('City or town');
    expect(await screen.findByText(/Could not load the cities/)).toBeVisible();
  });
});

describe('address suggestions', () => {
  it('asks for the city first', async () => {
    await open();
    expect(address()).toBeDisabled();
    expect(address()).toHaveAccessibleDescription('Choose the city first');
    expect(screen.queryByRole('link', { name: 'Powered by Geoapify' })).not.toBeInTheDocument();
  });

  it('fills in a house and moves the marker, which can be corrected', async () => {
    const { api } = await open(saved, suggest(house, street));
    await screen.findByRole('button', { name: 'City or town: Kyiv' });
    expect(screen.getByRole('link', { name: 'Powered by Geoapify' })).toBeVisible();
    expect(screen.getByRole('link', { name: '© OpenStreetMap' })).toBeVisible();
    await userEvent.clear(address());
    await userEvent.type(address(), 'Хреща');
    expect(await screen.findByRole('option', { name: house.address })).toBeVisible();
    expect(searches(api.get, `/cities/${kyiv.id}/addresses`)).toEqual(['Хреща']);
    await userEvent.keyboard('{ArrowDown}{Enter}');
    expect(address()).toHaveValue(house.address);
    expect(map.value).toEqual(house.geo);
    expect(map.view).toEqual({ center: house.geo, zoom: 17 });
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();

    const corrected = { lng: 30.6, lat: 50.5 };
    act(() => map.onChange(corrected));
    api.put.mockResolvedValue(saved);
    await press('Save');
    await waitFor(() => expect(api.put).toHaveBeenCalled());
    expect(api.put.mock.calls[0]![1]).toMatchObject({ address: house.address, geo: corrected });
  });

  it('fills in a street without moving the marker', async () => {
    await open(saved, suggest(street));
    await screen.findByRole('button', { name: 'City or town: Kyiv' });
    await userEvent.type(address(), '2');
    await userEvent.click(await screen.findByRole('option', { name: street.address }));
    expect(address()).toHaveValue(street.address);
    expect(map.view).toEqual({ center: street.geo, zoom: 16 });
    expect(map.value).toEqual(saved.geo);
    // Editing the text leaves the marker where it is.
    await userEvent.type(address(), ', 22');
    expect(map.value).toEqual(saved.geo);
  });

  it.each([
    ['nothing is found', []],
    ['the search fails', new ApiError('x', { status: 503, code: 'ADDRESS_SEARCH_UNAVAILABLE' })],
  ])('lets the user continue by hand when %s', async (_, found) => {
    const { api } = await open(saved, { [`/cities/${kyiv.id}/addresses`]: found });
    await screen.findByRole('button', { name: 'City or town: Kyiv' });
    await userEvent.type(address(), '2');
    await waitFor(() => expect(address()).toHaveAccessibleDescription(/Type the address by hand/));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    api.put.mockResolvedValue({ ...saved, address: 'Main 12' });
    await press('Save');
    expect(await screen.findByText('Changes saved')).toBeVisible();
    expect(api.put.mock.calls[0]![1]).toMatchObject({ address: 'Main 12' });
  });

  it('searches from 3 characters', async () => {
    const { api } = await open(saved, suggest(house));
    await screen.findByRole('button', { name: 'City or town: Kyiv' });
    await userEvent.clear(address());
    await userEvent.type(address(), 'Хр');
    await new Promise((resolve) => setTimeout(resolve, 400));
    expect(searches(api.get, `/cities/${kyiv.id}/addresses`)).toEqual([]);
  });
});
