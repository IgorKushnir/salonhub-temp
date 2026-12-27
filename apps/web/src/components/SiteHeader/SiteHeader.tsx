import { useTranslations } from 'next-intl';
import { AccountLink } from '@/components/AccountLink';
import { LocaleSwitcher } from '@/components/LocaleSwitcher';
import { Link } from '@/i18n/navigation';

/** Top of every page. */
export function SiteHeader() {
  const t = useTranslations('site');
  return (
    <header className="border-b border-border">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-4">
        <Link href="/" className="text-title-l font-semibold">
          {t('name')}
        </Link>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <AccountLink />
          <LocaleSwitcher />
        </div>
      </div>
    </header>
  );
}
