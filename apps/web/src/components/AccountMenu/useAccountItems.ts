import type { IconName } from '@salonhub/shared/components';
import { useMeQuery } from '@salonhub/shared/queries';
import { useTranslations } from 'next-intl';

/** The pages of a signed-in user. Call it only for one: it loads the profile. */
export function useAccountItems() {
  const t = useTranslations('account');
  const me = useMeQuery();
  const item = (href: string, label: string, icon: IconName) => ({ key: href, href, label, icon });
  return [
    // Only an admin learns that there is a panel.
    ...(me.data?.is_admin ? [item('/admin', t('admin'), 'chart')] : []),
    item('/businesses', t('businesses'), 'users'),
    item('/favorites', t('favorites'), 'heart'),
    item('/visits', t('visits'), 'check'),
    item('/reviews', t('reviews'), 'chat'),
    item('/profile', t('profile'), 'user'),
  ];
}
