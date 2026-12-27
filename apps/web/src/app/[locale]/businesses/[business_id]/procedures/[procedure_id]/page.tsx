import { routing } from '@salonhub/internationalization';
import type { Metadata } from 'next';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { EditProcedure } from '@/components/ProcedurePage';
import { PrivatePage } from '@/components/PrivatePage';
import { privateMetadata } from '@/lib/seo';

type Props = PageProps<'/[locale]/businesses/[business_id]/procedures/[procedure_id]'>;

export const generateMetadata = ({ params }: Props): Promise<Metadata> =>
  privateMetadata(params, 'procedure_edit');

export default async function EditProcedurePage({ params }: Props) {
  const { locale, business_id, procedure_id } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations('procedure_edit');

  return (
    <PrivatePage title={t('title')}>
      <EditProcedure business_id={business_id} procedure_id={procedure_id} />
    </PrivatePage>
  );
}
