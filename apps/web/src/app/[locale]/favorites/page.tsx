import { routing } from '@salonhub/internationalization';
import type { Metadata } from 'next';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { MyFavorites } from '@/components/MyFavorites';
import { PrivatePage } from '@/components/PrivatePage';
import { privateMetadata } from '@/lib/seo';

type Props = PageProps<'/[locale]/favorites'>;

export const generateMetadata = ({ params }: Props): Promise<Metadata> =>
  privateMetadata(params, 'my_favorites');

export default async function Page({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations('my_favorites');

  return (
    <PrivatePage title={t('title')}>
      <MyFavorites />
    </PrivatePage>
  );
}
