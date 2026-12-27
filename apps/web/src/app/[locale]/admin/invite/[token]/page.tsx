import { routing } from '@salonhub/internationalization';
import type { Metadata } from 'next';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { AdminInviteJoin } from '@/components/AdminInviteJoin';
import { PrivatePage } from '@/components/PrivatePage';
import { privateMetadata } from '@/lib/seo';

type Props = PageProps<'/[locale]/admin/invite/[token]'>;

/** The token is in the address, so no other site may learn it. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { ...(await privateMetadata(params, 'admin_invite')), referrer: 'no-referrer' };
}

export default async function AdminInvitePage({ params }: Props) {
  const { locale, token } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations('admin_invite');

  return (
    <PrivatePage narrow title={t('title')}>
      <AdminInviteJoin token={token} />
    </PrivatePage>
  );
}
