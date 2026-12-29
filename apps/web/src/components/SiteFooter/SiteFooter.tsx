import { useTranslations } from 'next-intl';
import { AddBusinessLink } from '@/components/AddBusinessLink';
import type { CategoryLink } from '@/components/CategoriesProvider';
import { Link } from '@/i18n/navigation';
import { searchHref } from '@/lib/search';

/** Bottom of every page. Without categories when they could not be loaded. */
export function SiteFooter({ categories }: { categories: CategoryLink[] }) {
  const t = useTranslations('site');
  const column = 'flex flex-col items-start gap-3';
  const link = 'text-text-primary hover:text-primary';
  return (
    <footer className="border-t border-border bg-surface-page">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 text-sm md:grid-cols-3">
        <p className="m-0 text-title-l font-bold tracking-wide uppercase">{t('name')}</p>
        <nav aria-label={t('footer')} className="grid gap-8 sm:grid-cols-2 md:col-span-2">
          <div className={column}>
            <Link href={searchHref({})} className={link}>
              {t('all_businesses')}
            </Link>
            {categories.map(({ slug, name }) => (
              <Link key={slug} href={searchHref({ category: slug })} className={link}>
                {name}
              </Link>
            ))}
          </div>
          <div className={column}>
            <AddBusinessLink className={link}>{t('add_business')}</AddBusinessLink>
          </div>
        </nav>
      </div>
      <p className="m-0 border-t border-border px-4 py-4 text-center text-sm text-text-secondary">
        © {t('name')}
      </p>
    </footer>
  );
}
