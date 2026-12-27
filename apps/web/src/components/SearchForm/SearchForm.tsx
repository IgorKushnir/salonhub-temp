'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  localizeName,
  type PublicCity,
  SearchFormSchema,
  type SearchFormInput,
} from '@salonhub/shared';
import { Button, Icon, Input, Select } from '@salonhub/shared/components';
import { useCitySearchQuery, useHasCategory } from '@salonhub/shared/queries';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useRouter } from '@/i18n/navigation';
import { type Search, searchHref } from '@/lib/search';
import { useDebounced } from '@/lib/use-debounced';

export interface SearchFormProps {
  /** The current search. Give the form a new `key` when it changes. */
  search?: Search;
  /** The city of the current search. */
  city?: PublicCity | null;
}

/** What to look for and where. Opens the page of the results. */
export function SearchForm({ search = {}, city = null }: SearchFormProps) {
  const t = useTranslations('search');
  const router = useRouter();
  const hasCategory = useHasCategory();
  const { register, handleSubmit, watch, setValue, formState } = useForm<SearchFormInput>({
    resolver: zodResolver(SearchFormSchema),
    defaultValues: { q: search.q ?? '', city: search.city ?? null },
  });

  const submit = handleSubmit(async ({ q, city: chosen }) => {
    const { category, sort } = search;
    const same = chosen === (search.city ?? null);
    // The page of a city without the category does not exist.
    const keeps = category && (same || !chosen || (await hasCategory(chosen, category)));
    router.push(
      searchHref({
        q,
        city: chosen ?? undefined,
        category: keeps ? category : undefined,
        sort,
        district: same ? search.district : undefined,
      }),
    );
  });

  return (
    <form
      role="search"
      aria-label={t('label')}
      noValidate
      onSubmit={submit}
      className="flex flex-col gap-4 md:flex-row md:items-start"
    >
      <Input
        {...register('q')}
        value={watch('q')}
        type="search"
        enterKeyHint="search"
        maxLength={100}
        aria-label={t('q')}
        controlSize="l"
        startAdornment={<Icon name="search" />}
        placeholder={t('q_placeholder')}
        error={formState.errors.q ? t('q_error') : undefined}
        className="min-w-0 md:flex-1"
      />
      <CityField
        current={city}
        value={watch('city')}
        onChange={(slug) => setValue('city', slug, { shouldDirty: true })}
      />
      <Button type="submit" size="xl" disabled={formState.isSubmitting} className="md:min-w-48">
        {t('submit')}
      </Button>
    </form>
  );
}

/** Offers only cities with businesses, because the others have no page. */
function CityField({
  current,
  value,
  onChange,
}: {
  current: PublicCity | null;
  value: string | null;
  onChange: (slug: string | null) => void;
}) {
  const t = useTranslations('search');
  const locale = useLocale();
  const [chosen, setChosen] = useState(current);
  const [search, setSearch] = useState('');
  const settled = useDebounced(search);
  const cities = useCitySearchQuery(settled);
  const name = chosen ? localizeName(chosen.name, locale) : t('any_city');
  const found = cities.data ?? [];

  return (
    <div className="min-w-0 md:flex-1">
      <Select
        controlSize="l"
        icon={<Icon name="pin" />}
        aria-label={`${t('city')}: ${name}`}
        searchable
        searchPlaceholder={t('city_search')}
        onSearchChange={setSearch}
        loading={search !== settled || (Boolean(search) && cities.isPending)}
        loadingLabel={t('city_loading')}
        emptyLabel={t(cities.isError ? 'city_failed' : 'city_empty')}
        renderValue={() => name}
        options={[
          ...(search ? [] : [{ value: '', label: t('any_city') }]),
          ...found.map(({ slug, name: names, region }) => ({
            value: slug,
            label: localizeName(names, locale),
            description: region ? localizeName(region, locale) : undefined,
          })),
        ]}
        value={value ?? ''}
        onChange={(slug) => {
          setChosen(found.find((city) => city.slug === slug) ?? null);
          onChange(slug || null);
        }}
      />
    </div>
  );
}
