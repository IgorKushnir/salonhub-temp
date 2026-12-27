import { routing } from '@salonhub/internationalization';
import type { Metadata } from 'next';
import { hasLocale } from 'next-intl';
import { setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { AdminBusiness } from '@/components/AdminBusiness';
import { FormPage } from '@/components/FormPage';
import { privateMetadata } from '@/lib/seo';

type Props = PageProps<'/[locale]/admin/businesses/[business_id]'>;

export const generateMetadata = ({ params }: Props): Promise<Metadata> =>
  privateMetadata(params, 'admin_business');

export default async function Page({ params }: Props) {
  const { locale, business_id } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  return (
    <FormPage>
      <AdminBusiness business_id={business_id} />
    </FormPage>
  );
}
