'use client';

import { Button, Notice } from '@salonhub/shared/components';
import { useFavoriteQuery, useSetFavoriteMutation } from '@salonhub/shared/queries';
import { useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/navigation';
import { useErrorMessage } from '@/lib/form-errors';
import { useSignedIn } from '@/lib/session';

/** Heart that saves a business. A visitor signs in first and comes back to the same page. */
export function FavoriteButton({ business_id }: { business_id: string }) {
  const t = useTranslations('public_business');
  const router = useRouter();
  const errorMessage = useErrorMessage();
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
        variant="primary-outline"
        aria-label={t('favorite')}
        aria-pressed={saved}
        // Until the state is known, a click could mean either.
        disabled={set.isPending || (signedIn && favorite.isPending)}
        onClick={choose}
      >
        <svg
          viewBox="0 0 24 24"
          aria-hidden="true"
          className="size-5"
          fill={saved ? 'currentColor' : 'none'}
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
        >
          <path d="M12 20.5 4.2 12.8a5 5 0 0 1 7.1-7.1l.7.8.7-.8a5 5 0 0 1 7.1 7.1Z" />
        </svg>
      </Button>
      <Notice tone="error">{errorMessage(set.error)}</Notice>
    </>
  );
}
