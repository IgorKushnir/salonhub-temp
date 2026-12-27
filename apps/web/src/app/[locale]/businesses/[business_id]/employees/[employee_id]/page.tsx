import { routing } from '@salonhub/internationalization';
import type { Metadata } from 'next';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { EditEmployee } from '@/components/EmployeePage';
import { PrivatePage } from '@/components/PrivatePage';
import { privateMetadata } from '@/lib/seo';

type Props = PageProps<'/[locale]/businesses/[business_id]/employees/[employee_id]'>;

export const generateMetadata = ({ params }: Props): Promise<Metadata> =>
  privateMetadata(params, 'employee_edit');

export default async function EditEmployeePage({ params }: Props) {
  const { locale, business_id, employee_id } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations('employee_edit');

  return (
    <PrivatePage title={t('title')}>
      <EditEmployee business_id={business_id} employee_id={employee_id} />
    </PrivatePage>
  );
}
