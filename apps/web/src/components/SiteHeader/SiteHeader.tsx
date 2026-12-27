import { buttonClasses } from '@salonhub/shared/components';
import { useTranslations } from 'next-intl';
import { AccountLink } from '@/components/AccountLink';
import { LocaleSwitcher } from '@/components/LocaleSwitcher';
import { Link } from '@/i18n/navigation';

/** Top of every page. */
export function SiteHeader() {
  const t = useTranslations('site');
  return (
    <header className="border-b border-border bg-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-3 px-4 py-4">
        <div className="order-2 flex flex-1 lg:order-1">
          <LocaleSwitcher />
        </div>
        <Link
          href="/"
          className="order-1 w-full text-center text-title-xl font-bold tracking-wide text-text-primary uppercase lg:order-2 lg:w-auto"
        >
          {t('name')}
        </Link>
        <div className="order-3 flex w-full flex-wrap items-center justify-center gap-x-4 gap-y-2 sm:w-auto sm:flex-1 sm:justify-end">
          <Link href="/businesses/new" className={`${buttonClasses()} hover:text-white`}>
            {t('add_business')}
          </Link>
          <AccountLink />
        </div>
      </div>
    </header>
  );
}
