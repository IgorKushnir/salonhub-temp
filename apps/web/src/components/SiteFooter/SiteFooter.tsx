import { useTranslations } from 'next-intl';
import type { CategoryLink } from '@/components/CategoriesProvider';
import { Link } from '@/i18n/navigation';
import { searchHref } from '@/lib/search';

/** Bottom of every page. Without categories when they could not be loaded. */
export function SiteFooter({ categories }: { categories: CategoryLink[] }) {
  const t = useTranslations('site');
  return (
    <footer className="mt-12 border-t border-border">
      <nav
        aria-label={t('footer')}
        className="mx-auto flex max-w-6xl flex-wrap gap-x-6 gap-y-3 px-4 py-8 text-sm"
      >
        <Link href={searchHref({})}>{t('all_businesses')}</Link>
        {categories.map(({ slug, name }) => (
          <Link key={slug} href={searchHref({ category: slug })}>
            {name}
          </Link>
        ))}
        <Link href="/businesses/new">{t('add_business')}</Link>
      </nav>
    </footer>
  );
}
