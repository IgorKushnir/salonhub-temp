'use client';

import { Button, Notice } from '@salonhub/shared/components';
import { useTranslations } from 'next-intl';

export interface MoreButtonProps {
  list: {
    hasNextPage: boolean;
    isFetchingNextPage: boolean;
    isFetchNextPageError: boolean;
    fetchNextPage: () => unknown;
  };
}

/** Loads the next page of a list, when there is one. */
export function MoreButton({ list }: MoreButtonProps) {
  const t = useTranslations('business');
  const tList = useTranslations('businesses');
  return (
    <>
      {list.isFetchNextPageError ? <Notice tone="error">{t('load_failed')}</Notice> : null}
      {list.hasNextPage ? (
        <Button
          variant="primary-outline"
          className="self-center"
          disabled={list.isFetchingNextPage}
          onClick={() => void list.fetchNextPage()}
        >
          {tList('more')}
        </Button>
      ) : null}
    </>
  );
}
