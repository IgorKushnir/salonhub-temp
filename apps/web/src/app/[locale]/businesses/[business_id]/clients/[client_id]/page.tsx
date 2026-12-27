import { routing } from '@salonhub/internationalization';
import type { Metadata } from 'next';
import { hasLocale } from 'next-intl';
import { setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { PrivatePage } from '@/components/PrivatePage';
import { ClientPage } from '@/components/ClientPage';
import { privateMetadata } from '@/lib/seo';

type Props = PageProps<'/[locale]/businesses/[business_id]/clients/[client_id]'>;

export const generateMetadata = ({ params }: Props): Promise<Metadata> =>
  privateMetadata(params, 'client_page');

export default async function OneClientPage({ params }: Props) {
  const { locale, business_id, client_id } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  return (
    <PrivatePage>
      <ClientPage business_id={business_id} client_id={client_id} />
    </PrivatePage>
  );
}
