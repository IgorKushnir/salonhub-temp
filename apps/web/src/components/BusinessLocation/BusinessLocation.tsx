'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  type AddressSuggestion,
  type City,
  LocationFormSchema,
  localizeName,
  MIN_ADDRESS_SEARCH,
  type Location,
  type LocationFormInput,
  type LocationFormOutput,
  type OwnedBusinessDetails,
} from '@salonhub/shared';
import {
  Autocomplete,
  Button,
  Field,
  MapPicker,
  type MapArea,
  Notice,
  Select,
  Textarea,
} from '@salonhub/shared/components';
import {
  useAddressesQuery,
  useCitiesQuery,
  useCityQuery,
  useSetLocationMutation,
} from '@salonhub/shared/queries';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { BusinessSection } from '@/components/BusinessSection';
import { LoadFailed } from '@/components/LoadFailed';
import { useErrorMessage, useFieldError, useFocusFirstError } from '@/lib/form-errors';
import { keepNewer } from '@/lib/keep-newer';
import { useDebounced } from '@/lib/use-debounced';

export function BusinessLocation({ business_id }: { business_id: string }) {
  return (
    <BusinessSection business_id={business_id} back="business" managersOnly>
      {(business) => <LocationForm key={business.id} business={business} />}
    </BusinessSection>
  );
}

const toForm = (location: Location | null): LocationFormInput => ({
  city_id: location?.city_id ?? '',
  district_id: location?.district_id ?? null,
  address: location?.address ?? '',
  geo: location?.geo ?? null,
  directions_note: location?.directions_note ?? '',
});
const ZOOM = { city: 12, street: 16, house: 17 };

function LocationForm({ business }: { business: OwnedBusinessDetails }) {
  const t = useTranslations('business_location');
  const tBusiness = useTranslations('business');
  const tFields = useTranslations('fields');
  const locale = useLocale();
  const save = useSetLocationMutation(business.id);
  const errorMessage = useErrorMessage();
  const form = useForm<LocationFormInput, unknown, LocationFormOutput>({
    resolver: zodResolver(LocationFormSchema),
    defaultValues: toForm(business.location),
    shouldFocusError: false,
  });
  const { register, handleSubmit, watch, setValue, formState } = form;
  // Read on every render: react-hook-form tracks only what the last render has read.
  const { isDirty } = formState;
  const formRef = useFocusFirstError(formState);
  const fieldError = useFieldError(formState.errors);
  const update = { shouldValidate: formState.isSubmitted, shouldDirty: true };

  const city_id = watch('city_id') || null;
  const city = useCityQuery(city_id);
  const districts = city.data?.districts ?? [];
  const saved = business.location;
  const [view, setView] = useState<MapArea | null>(
    saved && { center: saved.geo, zoom: ZOOM.house },
  );

  const chooseCity = ({ id, center }: City) => {
    if (id === city_id) return;
    setValue('city_id', id, update);
    // They belong to the previous city.
    setValue('district_id', null, update);
    setValue('address', '', { shouldDirty: true });
    setValue('geo', null, { shouldDirty: true });
    setView(center && { center, zoom: ZOOM.city });
  };
  const chooseAddress = ({ address, geo, is_exact }: AddressSuggestion) => {
    setValue('address', address, update);
    if (is_exact) setValue('geo', geo, update);
    setView({ center: geo, zoom: is_exact ? ZOOM.house : ZOOM.street });
  };

  return (
    <form
      ref={formRef}
      noValidate
      onSubmit={handleSubmit((input) => {
        const show = keepNewer(form);
        save.mutate(input, { onSuccess: (location) => show(toForm(location)) });
      })}
      className="flex flex-col gap-6"
    >
      <CitySelect
        current={city.data ?? null}
        value={city_id}
        onChange={chooseCity}
        error={fieldError('city_id')}
      />
      {city.isError && !city.data ? <LoadFailed onRetry={() => void city.refetch()} /> : null}
      {districts.length ? (
        <Field htmlFor="location-district" label={tFields('district_id')}>
          <Select
            aria-label={tFields('district_id')}
            options={[
              { value: '', label: t('no_district') },
              ...districts.map(({ id, name }) => ({
                value: id,
                label: localizeName(name, locale),
              })),
            ]}
            value={watch('district_id') ?? ''}
            onChange={(id) => setValue('district_id', id || null, update)}
          />
        </Field>
      ) : null}
      <AddressInput
        key={city_id}
        city_id={city_id}
        value={watch('address')}
        onChange={(address) => setValue('address', address, update)}
        onChoose={chooseAddress}
        error={fieldError('address')}
      />
      <MapPicker
        label={t('map')}
        hint={t('map_hint')}
        error={fieldError('geo')}
        value={watch('geo')}
        onChange={(geo) => setValue('geo', geo, update)}
        view={view}
        markerLabel={t('marker')}
        zoomInLabel={t('zoom_in')}
        zoomOutLabel={t('zoom_out')}
        placeLabel={t('place')}
        failedLabel={t('map_failed')}
        retryLabel={tBusiness('retry')}
        tileUrl={process.env.NEXT_PUBLIC_MAP_TILE_URL || undefined}
      />
      <Textarea
        {...register('directions_note')}
        value={watch('directions_note')}
        label={tFields('directions_note')}
        hint={t('directions_hint')}
        maxLength={500}
        rows={3}
        error={fieldError('directions_note')}
      />
      <Notice tone="error">{errorMessage(save.error)}</Notice>
      {save.isSuccess && !isDirty ? <Notice tone="success">{tBusiness('saved')}</Notice> : null}
      <Button type="submit" size="l" full disabled={save.isPending}>
        {tBusiness('save')}
      </Button>
    </form>
  );
}

/** Cities are searched on the server: the whole list is too long for one field. */
function CitySelect({
  current,
  value,
  onChange,
  error,
}: {
  /** The chosen city, which may be absent from the found ones. */
  current: City | null;
  value: string | null;
  onChange: (city: City) => void;
  error?: string;
}) {
  const t = useTranslations('business_location');
  const label = useTranslations('fields')('city_id');
  const locale = useLocale();
  const [search, setSearch] = useState('');
  const settled = useDebounced(search);
  const cities = useCitiesQuery(settled);
  const chosen = current ?? cities.data?.find(({ id }) => id === value);

  return (
    <Field htmlFor="location-city" label={label} error={error}>
      <Select
        aria-label={chosen ? `${label}: ${localizeName(chosen.name, locale)}` : label}
        searchable
        searchPlaceholder={t('city_search')}
        onSearchChange={setSearch}
        loading={search !== settled || cities.isPending}
        loadingLabel={t('city_loading')}
        emptyLabel={t(cities.isError ? 'city_failed' : 'city_empty')}
        placeholder={t('city_placeholder')}
        // The name of a saved city comes a moment later; until then nothing says "Choose".
        renderValue={() => (chosen ? localizeName(chosen.name, locale) : value ? '…' : undefined)}
        options={(cities.data ?? []).map(({ id, name, region }) => ({
          value: id,
          label: localizeName(name, locale),
          description: region ? localizeName(region, locale) : undefined,
        }))}
        value={value}
        onChange={(id) => {
          const city = cities.data?.find((found) => found.id === id);
          if (city) onChange(city);
        }}
      />
    </Field>
  );
}

function AddressInput({
  city_id,
  value,
  onChange,
  onChoose,
  error,
}: {
  city_id: string | null;
  value: string;
  onChange: (address: string) => void;
  onChoose: (suggestion: AddressSuggestion) => void;
  error?: string;
}) {
  const t = useTranslations('business_location');
  const label = useTranslations('fields')('address');
  /** Only what the user typed: a saved or chosen address needs no suggestions. */
  const [typed, setTyped] = useState('');
  const settled = useDebounced(typed);
  const found = useAddressesQuery(city_id, settled);
  const current = typed === settled && typed.trim().length >= MIN_ADDRESS_SEARCH;
  const suggestions = current ? (found.data ?? []) : [];
  const nothing = current && (found.isError || found.data?.length === 0);

  return (
    <div className="flex flex-col gap-1">
      <Autocomplete
        label={label}
        disabled={!city_id}
        value={value}
        onChange={(address) => {
          setTyped(address);
          onChange(address);
        }}
        suggestions={suggestions.map((suggestion) => ({
          ...suggestion,
          label: suggestion.address,
        }))}
        onSelect={({ address, geo, is_exact }) => {
          setTyped('');
          onChoose({ address, geo, is_exact });
        }}
        status={
          nothing
            ? t('address_manual')
            : suggestions.length
              ? t('suggestions', { count: suggestions.length })
              : undefined
        }
        hint={t(!city_id ? 'address_no_city' : nothing ? 'address_manual' : 'address_hint')}
        error={error}
      />
      {city_id ? (
        <p className="m-0 text-xs text-text-secondary">
          {t.rich('credits', {
            geoapify: (text) => (
              <a href="https://www.geoapify.com/" target="_blank" rel="noreferrer">
                {text}
              </a>
            ),
            osm: (text) => (
              <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
                {text}
              </a>
            ),
          })}
        </p>
      ) : null}
    </div>
  );
}
