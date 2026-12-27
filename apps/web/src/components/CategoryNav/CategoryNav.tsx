import { useTranslations } from 'next-intl';
import type { CategoryLink } from '@/components/CategoriesProvider';
import { Link } from '@/i18n/navigation';
import { type Search, searchHref } from '@/lib/search';

export interface CategoryNavProps {
  categories: CategoryLink[];
  /** The current search; another category keeps the rest of it and starts at the first page. */
  search?: Search;
  /** Offers to leave the category. */
  withAll?: boolean;
}

/** Row of links to the categories. It scrolls sideways on a small screen. */
export function CategoryNav({ categories, search = {}, withAll = false }: CategoryNavProps) {
  const t = useTranslations('salons');
  const items = [
    ...(withAll ? [{ slug: undefined, name: t('all_categories') }] : []),
    ...categories,
  ];
  return (
    <nav aria-label={t('categories')}>
      <ul className="m-0 flex list-none gap-5 overflow-x-auto p-1 lg:flex-wrap lg:gap-x-6 lg:gap-y-2">
        {items.map(({ slug, name }) => {
          const current = withAll && slug === search.category;
          return (
            <li key={slug ?? ''} className="shrink-0">
              <Link
                href={searchHref({ ...search, category: slug, page: undefined })}
                aria-current={current ? 'page' : undefined}
                className={`block border-b-2 py-1 text-sm font-semibold transition-colors duration-200 hover:text-primary ${
                  current ? 'border-primary text-primary' : 'border-transparent text-text-primary'
                }`}
              >
                {name}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
