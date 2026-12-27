import { routing } from '@salonhub/internationalization';
import type { Metadata } from 'next';
import { hasLocale } from 'next-intl';
import { setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { BusinessHome } from '@/components/BusinessHome';
import { PrivatePage } from '@/components/PrivatePage';
import { privateMetadata } from '@/lib/seo';

type Props = PageProps<'/[locale]/businesses/[business_id]'>;

export const generateMetadata = ({ params }: Props): Promise<Metadata> =>
  privateMetadata(params, 'business_home');

export default async function BusinessPage({ params }: Props) {
  const { locale, business_id } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  return (
    <PrivatePage>
      <BusinessHome business_id={business_id} />
    </PrivatePage>
  );
}
