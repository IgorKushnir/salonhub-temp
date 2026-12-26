import { routing } from '@salonhub/internationalization';
import type { Metadata } from 'next';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { EmployeeList } from '@/components/EmployeeList';
import { FormPage } from '@/components/FormPage';
import { privateMetadata } from '@/lib/seo';

type Props = PageProps<'/[locale]/businesses/[business_id]/employees'>;

export const generateMetadata = ({ params }: Props): Promise<Metadata> =>
  privateMetadata(params, 'employees');

export default async function EmployeesPage({ params }: Props) {
  const { locale, business_id } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations('employees');

  return (
    <FormPage title={t('title')}>
      <EmployeeList business_id={business_id} />
    </FormPage>
  );
}
