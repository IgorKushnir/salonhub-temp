import { screen } from '@testing-library/react';
import { createTranslator } from 'next-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import en from '@salonhub/internationalization/messages/en.json';
import ua from '@salonhub/internationalization/messages/ua.json';
import { loadResults, type Results } from '@/lib/results';
import { cards, categories, kyivWithDistricts, lviv, pageOf } from '@/test/market';
import { renderApp } from '@/test/render';
import { ResultsPage, resultsMetadata } from './ResultsPage';

vi.mock('@/i18n/navigation', () => import('@/test/navigation'));
vi.mock('next/navigation', async () => ({
  ...(await import('@/test/search-params')),
  notFound: () => {
    throw new Error('NOT_FOUND');
  },
}));
vi.mock('@/lib/results', () => ({ loadResults: vi.fn() }));
vi.mock('next-intl/server', () => ({
  setRequestLocale: vi.fn(),
  getTranslations: ({ locale, namespace }: { locale: 'en' | 'ua'; namespace: 'salons' }) =>
    Promise.resolve(createTranslator({ locale, namespace, messages: locale === 'en' ? en : ua })),
}));

const results: Results = {
  city: kyivWithDistricts,
  category: categories[0]!,
  categories,
  list: pageOf(cards(2)),
};
const kyivNails = { locale: 'en', city: 'kyiv', category: 'nails' };

describe('ResultsPage', () => {
  beforeEach(() => {
    window.history.replaceState(null, '', '/');
    vi.mocked(loadResults).mockResolvedValue(results);
  });

  it('names the category and the city, and shows the businesses', async () => {
    renderApp(await ResultsPage({ params: Promise.resolve(kyivNails) }));
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Nails in Kyiv');
    expect(screen.getAllByRole('article')).toHaveLength(2);
    expect(loadResults).toHaveBeenCalledWith('en', { city: 'kyiv', category: 'nails' });
  });

  it('tells cities with one name apart by the region', async () => {
    vi.mocked(loadResults).mockResolvedValue({
      ...results,
      city: { ...kyivWithDistricts, ...lviv },
    });
    renderApp(await ResultsPage({ params: Promise.resolve(kyivNails) }));
    expect(screen.getByText('Lviv region')).toBeVisible();
  });

  it('names the versions of the page and lets it be indexed', async () => {
    const metadata = await resultsMetadata(Promise.resolve({ ...kyivNails, locale: 'ua' }));
    expect(metadata).toMatchObject({
      title: 'Nails у місті Київ | SalonHub',
      alternates: {
        canonical: expect.stringMatching(/\/ua\/kyiv\/salons\/nails$/),
        languages: { en: expect.stringMatching(/\/en\/kyiv\/salons\/nails$/) },
      },
    });
    expect(metadata).not.toHaveProperty('robots');
  });

  it('does not let an empty page be indexed', async () => {
    vi.mocked(loadResults).mockResolvedValue({ ...results, city: null, list: pageOf([]) });
    expect(
      await resultsMetadata(Promise.resolve({ locale: 'en', category: 'nails' })),
    ).toMatchObject({ title: 'Nails in Ukraine | SalonHub', robots: { index: false } });
  });

  it('does not exist in another language', async () => {
    await expect(ResultsPage({ params: Promise.resolve({ locale: 'de' }) })).rejects.toThrow(
      'NOT_FOUND',
    );
  });
});
