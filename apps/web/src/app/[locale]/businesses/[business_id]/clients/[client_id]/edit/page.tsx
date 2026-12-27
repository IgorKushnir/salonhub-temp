import { routing } from '@salonhub/internationalization';
import type { Metadata } from 'next';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { PrivatePage } from '@/components/PrivatePage';
import { EditClient } from '@/components/ClientPage';
import { privateMetadata } from '@/lib/seo';

type Props = PageProps<'/[locale]/businesses/[business_id]/clients/[client_id]/edit'>;

export const generateMetadata = ({ params }: Props): Promise<Metadata> =>
  privateMetadata(params, 'client_edit');

export default async function EditClientPage({ params }: Props) {
  const { locale, business_id, client_id } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations('client_edit');

  return (
    <PrivatePage title={t('title')}>
      <EditClient business_id={business_id} client_id={client_id} />
    </PrivatePage>
  );
}
