import { routing } from '@salonhub/internationalization';
import type { Metadata } from 'next';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { InviteJoin } from '@/components/InviteJoin';
import { FormPage } from '@/components/FormPage';
import { privateMetadata } from '@/lib/seo';

type Props = PageProps<'/[locale]/invite/[token]'>;

/** The token is in the address, so no other site may learn it. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { ...(await privateMetadata(params, 'invite')), referrer: 'no-referrer' };
}

export default async function InvitePage({ params }: Props) {
  const { locale, token } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations('invite');

  return (
    <FormPage title={t('title')}>
      <InviteJoin token={token} />
    </FormPage>
  );
}
