import { routing } from '@salonhub/internationalization';
import type { Metadata } from 'next';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { NewBusinessForm } from '@/components/NewBusinessForm';
import { FormPage } from '@/components/FormPage';
import { privateMetadata } from '@/lib/seo';

type Props = PageProps<'/[locale]/businesses/new'>;

export const generateMetadata = ({ params }: Props): Promise<Metadata> =>
  privateMetadata(params, 'business_new');

export default async function NewBusinessPage({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations('business_new');

  return (
    <FormPage title={t('title')}>
      <NewBusinessForm />
    </FormPage>
  );
}
