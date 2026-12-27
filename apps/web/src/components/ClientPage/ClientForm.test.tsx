import { ApiError } from '@salonhub/shared/api';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { storeTokens } from '@/lib/api';
import { answer, business } from '@/test/business';
import { router } from '@/test/navigation';
import { authResult, renderApp } from '@/test/render';
import { findToast, toasts } from '@/test/toasts';
import { client, visitAnswers } from '@/test/visits';
import { EditClient, NewClient } from './ClientForm';

vi.mock('@/i18n/navigation', () => import('@/test/navigation'));

beforeEach(() => {
  vi.clearAllMocks();
  storeTokens(authResult.tokens);
});

const url = `/businesses/${business.id}/clients`;
const field = (name: string | RegExp) => screen.getByRole('textbox', { name });
const page = {
  pathname: '/businesses/[business_id]/clients/[client_id]',
  params: { business_id: business.id, client_id: client.id },
};
const taken = (code: string) =>
  new ApiError('x', { status: 409, code, data: { client_id: business.id } });

async function add() {
  const app = renderApp(<NewClient business_id={business.id} />, ({ get }) =>
    answer(get, visitAnswers()),
  );
  await screen.findByRole('button', { name: 'Add' });
  return { ...app, save: () => userEvent.click(screen.getByRole('button', { name: 'Add' })) };
}
async function edit(saved = client) {
  const app = renderApp(<EditClient business_id={business.id} client_id={client.id} />, ({ get }) =>
    answer(get, { ...visitAnswers(), [`${url}/${client.id}`]: saved }),
  );
  await screen.findByRole('button', { name: 'Save' });
  return { ...app, save: () => userEvent.click(screen.getByRole('button', { name: 'Save' })) };
}

describe('a new client', () => {
  it('needs only a first name, and their page opens', async () => {
    const { api, save } = await add();
    api.post.mockResolvedValue(client);
    await userEvent.type(field('First name'), ' Olena ');
    await save();
    expect(api.post).toHaveBeenCalledExactlyOnceWith(url, { first_name: 'Olena' });
    await waitFor(() => expect(router.replace).toHaveBeenCalledExactlyOnceWith(page));
  });

  it('is sent with everything that was filled in', async () => {
    const { api, save } = await add();
    api.post.mockResolvedValue(client);
    await userEvent.type(field('First name'), 'Olena');
    await userEvent.type(field(/^Last name/), 'Marchuk');
    await userEvent.type(field(/^Phone/), '0671112233');
    await userEvent.type(field(/^Email/), 'olena@example.com');
    await userEvent.type(field(/^Private note/), 'Tea');
    await save();
    expect(api.post).toHaveBeenCalledExactlyOnceWith(url, {
      first_name: 'Olena',
      last_name: 'Marchuk',
      phone: '+380671112233',
      email: 'olena@example.com',
      notes: 'Tea',
    });
  });

  it('is not sent without a name or with an incomplete phone', async () => {
    const { api, save } = await add();
    await userEvent.type(field(/^Phone/), '067');
    await save();
    expect((await screen.findAllByRole('alert')).map(({ textContent }) => textContent)).toEqual([
      'Enter the first name, up to 80 characters',
      'Enter the full phone number',
    ]);
    expect(api.post).not.toHaveBeenCalled();
  });

  it.each([
    ['CLIENT_PHONE_TAKEN', /^Phone/, 'Another client has this phone'],
    ['CLIENT_EMAIL_TAKEN', /^Email/, 'Another client has this email'],
  ])('leads to the client who has the contact: %s', async (code, name, text) => {
    const { api, save } = await add();
    api.post.mockRejectedValue(taken(code));
    await userEvent.type(field('First name'), 'Olena');
    await userEvent.type(field(/^Phone/), '0671112233');
    await userEvent.type(field(/^Email/), 'olena@example.com');
    await save();
    expect(await screen.findByRole('alert')).toHaveTextContent(text);
    expect(field(name)).toBeInvalid();
    expect(toasts('error')).toEqual([]);
    expect(screen.getByRole('link', { name: 'Open the existing client' })).toHaveAttribute(
      'href',
      `${url}/${business.id}`,
    );
    expect(field('First name')).toHaveValue('Olena');
    await userEvent.type(field(name), '{Backspace}');
    expect(screen.queryByRole('link', { name: /existing/ })).not.toBeInTheDocument();
  });
});

describe('editing a client', () => {
  it('sends only the changes and opens their page', async () => {
    const { api, save } = await edit();
    api.patch.mockResolvedValue(client);
    expect(field(/^Phone/)).toHaveValue('+38 (067) 111 22 33');
    await userEvent.clear(field(/^Last name/));
    await userEvent.type(field(/^Last name/), 'Bila');
    await userEvent.clear(field(/^Email/));
    await save();
    expect(api.patch).toHaveBeenCalledExactlyOnceWith(`${url}/${client.id}`, {
      last_name: 'Bila',
      email: null,
    });
    await waitFor(() => expect(router.replace).toHaveBeenCalledExactlyOnceWith(page));
  });

  it('leaves a foreign phone as it is until it is changed', async () => {
    const { api, save } = await edit({ ...client, phone: '+48123456789' });
    api.patch.mockResolvedValue(client);
    expect(field(/^Phone/)).toHaveValue('+48123456789');
    await userEvent.type(field(/^Last name/), 'a');
    await save();
    expect(api.patch).toHaveBeenCalledExactlyOnceWith(`${url}/${client.id}`, {
      last_name: 'Marchuka',
    });
  });

  it('sends nothing without changes', async () => {
    const { api, save } = await edit();
    await save();
    await waitFor(() => expect(router.replace).toHaveBeenCalledExactlyOnceWith(page));
    expect(api.patch).not.toHaveBeenCalled();
  });

  it('keeps the values after a failure', async () => {
    const { api, save } = await edit();
    api.patch.mockRejectedValue(new ApiError('Network Error'));
    await userEvent.type(field(/^Last name/), 'a');
    await save();
    expect(await findToast('error')).toHaveTextContent('Something went wrong');
    // Nothing is left in the page itself.
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(field(/^Last name/)).toHaveValue('Marchuka');
    expect(router.replace).not.toHaveBeenCalled();
  });
});
