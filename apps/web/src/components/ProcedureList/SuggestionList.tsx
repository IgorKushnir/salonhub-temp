'use client';

import { type CatalogSuggestion, localizeName } from '@salonhub/shared';
import { InfoCard, Typography } from '@salonhub/shared/components';
import { useCatalogSuggestionsQuery } from '@salonhub/shared/queries';
import { useLocale, useTranslations } from 'next-intl';
import { LoadFailed } from '@/components/LoadFailed';

/** What the business has suggested for the catalog and what became of it. */
export function SuggestionList({ business_id }: { business_id: string }) {
  const t = useTranslations('suggestions');
  const suggestions = useCatalogSuggestionsQuery(business_id);

  if (!suggestions.data) {
    return suggestions.isError ? (
      <LoadFailed text={t('load_failed')} onRetry={() => void suggestions.refetch()} />
    ) : null;
  }
  if (!suggestions.data.length) return null;
  return (
    <section className="flex flex-col gap-4 rounded-xl border border-border bg-white p-4 sm:p-6">
      <Typography variant="title-l" as="h2">
        {t('title')}
      </Typography>
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {suggestions.data.map((suggestion) => (
          <li key={suggestion.id} className="min-w-0 break-words">
            <Suggestion suggestion={suggestion} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function Suggestion({ suggestion }: { suggestion: CatalogSuggestion }) {
  const t = useTranslations('suggestions');
  const locale = useLocale();
  const { kind, category, name, status, reason, result } = suggestion;
  const named = (node: { name: Record<string, string> }) => localizeName(node.name, locale);
  return (
    <InfoCard title={name}>
      <span className="block text-sm text-text-secondary">
        {category ? t('group_in', { category: named(category) }) : t(`kind.${kind}`)}
      </span>
      <strong className="mt-1 block">{t(`status.${status}`)}</strong>
      {result ? (
        <span className="mt-1 block">
          {result.group
            ? t('use_group', { group: named(result.group), category: named(result.category) })
            : t('use_category', { category: named(result.category) })}
        </span>
      ) : null}
      {reason ? <span className="mt-1 block">{t('reason', { reason })}</span> : null}
    </InfoCard>
  );
}
