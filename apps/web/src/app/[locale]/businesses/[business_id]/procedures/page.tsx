import { routing } from '@salonhub/internationalization';
import type { Metadata } from 'next';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { ProcedureList } from '@/components/ProcedureList';
import { PrivatePage } from '@/components/PrivatePage';
import { privateMetadata } from '@/lib/seo';

type Props = PageProps<'/[locale]/businesses/[business_id]/procedures'>;

export const generateMetadata = ({ params }: Props): Promise<Metadata> =>
  privateMetadata(params, 'procedures');

export default async function ProceduresPage({ params }: Props) {
  const { locale, business_id } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations('procedures');

  return (
    <PrivatePage title={t('title')} description={t('description')}>
      <ProcedureList business_id={business_id} />
    </PrivatePage>
  );
}
