import { Breadcrumbs } from '@salonhub/shared/components';
import { useTranslations } from 'next-intl';
import type { CategoryLink } from '@/components/CategoriesProvider';
import { Link } from '@/i18n/navigation';
import { searchHref } from '@/lib/search';

export interface ResultsBreadcrumbsProps {
  /** The title of the current page. */
  title: string;
  /** Slug of the city of the page. */
  city?: string;
  category: CategoryLink | null;
}

/** Home, then the same list for all of Ukraine, then the current page. */
export function ResultsBreadcrumbs({ title, city, category }: ResultsBreadcrumbsProps) {
  const t = useTranslations('salons');
  const above = city
    ? [
        {
          label: category?.name ?? t('all_places'),
          href: searchHref({ category: category?.slug }),
        },
      ]
    : [];
  return (
    <Breadcrumbs
      label={t('breadcrumbs')}
      linkComponent={Link}
      items={[{ label: t('home'), href: '/' as const }, ...above, { label: title }]}
    />
  );
}
