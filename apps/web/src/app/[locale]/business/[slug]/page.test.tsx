import en from '@salonhub/internationalization/messages/en.json';
import ua from '@salonhub/internationalization/messages/ua.json';
import { ApiError } from '@salonhub/shared/api';
import { createTranslator } from 'next-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { serverApi } from '@/lib/server-api';
import { minimalBusiness, reviewPage } from '@/test/market';
import Page, { generateMetadata } from './page';

vi.mock('@/i18n/navigation', () => import('@/test/navigation'));
vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NOT_FOUND');
  },
  permanentRedirect: (path: string) => {
    throw new Error(`REDIRECT ${path}`);
  },
}));
vi.mock('next-intl/server', () => ({
  setRequestLocale: vi.fn(),
  getTranslations: (options: { locale: 'en' | 'ua'; namespace: 'public_business' }) =>
    Promise.resolve(createTranslator({ ...options, messages: options.locale === 'en' ? en : ua })),
}));

const get = vi.spyOn(serverApi, 'get');
const answer = (business: object | Error) =>
  get.mockImplementation((url) =>
    business instanceof Error
      ? Promise.reject(business)
      : Promise.resolve(url.endsWith('/reviews') ? reviewPage(1, 0, 0) : business),
  );
const props = (slug: string, locale = 'en') => ({
  params: Promise.resolve({ locale, slug }),
  searchParams: Promise.resolve({}),
});

describe('public business page', () => {
  beforeEach(() => void get.mockReset());

  it('shows the business and its first ten reviews', async () => {
    answer(minimalBusiness);
    const page = await Page(props('anna'));
    expect(page.props).toMatchObject({
      business: { slug: 'anna' },
      url: expect.stringMatching(/\/en\/business\/anna$/),
    });
    expect(get).toHaveBeenCalledWith('/businesses/by-slug/anna/reviews', {
      params: { page: 1, page_size: 10 },
    });
  });

  it.each(['en', 'ua'])('leads an old address to the current one: %s', async (locale) => {
    answer({ ...minimalBusiness, slug: 'salon-anna' });
    await expect(Page(props('anna', locale))).rejects.toThrow(
      `REDIRECT /${locale}/business/salon-anna`,
    );
  });

  it('is not found when the business is not public or the address is no slug', async () => {
    answer(new ApiError('x', { status: 404 }));
    await expect(Page(props('anna'))).rejects.toThrow('NOT_FOUND');
    await expect(Page(props('%D0%B0'))).rejects.toThrow('NOT_FOUND');
  });

  it('is an error, not "not found", when the API does not answer', async () => {
    const failure = new ApiError('x', { status: 0 });
    answer(failure);
    await expect(Page(props('anna'))).rejects.toBe(failure);
  });

  it('names the business, its category and city for search engines', async () => {
    answer(minimalBusiness);
    expect(await generateMetadata(props('anna', 'ua'))).toMatchObject({
      title: 'Nails by Anna: Нігті, Київ | SalonHub',
      description: expect.stringContaining('Нігті, Київ'),
      alternates: {
        canonical: expect.stringMatching(/\/ua\/business\/anna$/),
        languages: { en: expect.stringMatching(/\/en\/business\/anna$/) },
      },
    });
  });

  it('uses the beginning of its own description', async () => {
    answer({ ...minimalBusiness, description: `We  love\nnails. ${'a'.repeat(300)}` });
    const { description } = await generateMetadata(props('anna'));
    expect(description).toMatch(/^We love nails\. a+…$/);
    expect(description!.length).toBeLessThanOrEqual(160);
  });
});
