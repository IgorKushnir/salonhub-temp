'use client';

import { Button, Icon } from '@salonhub/shared/components';
import { useFavoriteQuery, useSetFavoriteMutation } from '@salonhub/shared/queries';
import { useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/navigation';
import { useSignedIn } from '@/lib/session';

/** Heart that saves a business. A visitor signs in first and comes back to the same page. */
export function FavoriteButton({ business_id }: { business_id: string }) {
  const t = useTranslations('public_business');
  const router = useRouter();
  const signedIn = useSignedIn() === true;
  const favorite = useFavoriteQuery(business_id, signedIn);
  const set = useSetFavoriteMutation(business_id);
  const saved = signedIn && favorite.data?.is_favorite === true;

  const choose = () => {
    if (signedIn) set.mutate(!saved);
    else router.push({ pathname: '/login', query: { redirect: window.location.pathname } });
  };

  return (
    <>
      <Button
        variant="ghost"
        aria-label={t('favorite')}
        aria-pressed={saved}
        // Until the state is known, a click could mean either.
        disabled={set.isPending || (signedIn && favorite.isPending)}
        onClick={choose}
        className="text-primary"
      >
        <Icon name="heart" filled={saved} className="size-6" />
      </Button>
    </>
  );
}
