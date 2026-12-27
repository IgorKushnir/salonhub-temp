import en from '@salonhub/internationalization/messages/en.json';
import ua from '@salonhub/internationalization/messages/ua.json';
import { ApiError } from '@salonhub/shared/api';
import { createTranslator } from 'next-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { serverApi } from '@/lib/server-api';
import { bookingUrl, olha, options } from '@/test/booking';
import Page, { generateMetadata } from './page';

vi.mock('@/i18n/navigation', () => import('@/test/navigation'));
vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NOT_FOUND');
  },
  permanentRedirect: (path: string) => {
    throw new Error(`REDIRECT ${path}`);
  },
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock('next-intl/server', () => ({
  setRequestLocale: vi.fn(),
  getTranslations: (options: { locale: 'en' | 'ua'; namespace: 'booking' }) =>
    Promise.resolve(createTranslator({ ...options, messages: options.locale === 'en' ? en : ua })),
}));

const get = vi.spyOn(serverApi, 'get');
const props = (slug = 'anna', query = {}, procedure_id = options.procedure.id, locale = 'en') => ({
  params: Promise.resolve({ locale, slug, procedure_id }),
  searchParams: Promise.resolve(query),
});

describe('booking page of a procedure', () => {
  beforeEach(() => void get.mockReset().mockResolvedValue(options));

  it('loads what can be booked and is hidden from search engines', async () => {
    const page = await Page(props());
    expect(page.props).toEqual({ options });
    expect(get).toHaveBeenCalledWith(`${bookingUrl}/booking`);
    expect(await generateMetadata(props())).toEqual({
      title: 'Manicure: book online | Nails by Anna | SalonHub',
      robots: { index: false },
    });
    const { title } = await generateMetadata(props('anna', {}, options.procedure.id, 'ua'));
    expect(title).toBe('Manicure: онлайн-запис | Nails by Anna | SalonHub');
  });

  it('is not found when nothing can be booked or the address is wrong', async () => {
    await expect(Page(props('anna', {}, 'x'))).rejects.toThrow('NOT_FOUND');
    await expect(Page(props('%D0%B0'))).rejects.toThrow('NOT_FOUND');
    expect(get).not.toHaveBeenCalled();
    get.mockRejectedValue(new ApiError('x', { status: 404 }));
    await expect(Page(props())).rejects.toThrow('NOT_FOUND');
    const failure = new ApiError('x', { status: 500 });
    get.mockRejectedValue(failure);
    await expect(Page(props())).rejects.toBe(failure);
  });

  it('leads an old address to the current one with the same choice', async () => {
    const choice = {
      employee: olha.id,
      starts_at: '2026-01-06T08:00:00.000Z',
      step: 'contacts',
    };
    const path = `/en/business/anna/book/${options.procedure.id}`;
    await expect(Page(props('old', { ...choice, utm: 'x' }))).rejects.toThrow(
      `REDIRECT ${path}?${new URLSearchParams(choice).toString()}`,
    );
  });
});
