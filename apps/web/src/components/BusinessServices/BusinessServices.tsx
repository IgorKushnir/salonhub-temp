'use client';

import { type Currency, localizeName, type PublicProcedure } from '@salonhub/shared';
import {
  Button,
  CoverImage,
  ImageViewer,
  Input,
  Notice,
  Select,
  Typography,
} from '@salonhub/shared/components';
import { useLocale, useTranslations } from 'next-intl';
import { useId, useState } from 'react';
import { Link } from '@/i18n/navigation';
import { useImageViewer } from '@/lib/image-viewer';
import { useProcedureText } from '@/lib/procedure-text';

/** Services shown before "Show more". */
const VISIBLE = 10;

type Node = PublicProcedure['category'];

/** Parts of a list by a node of the catalog, in the order in which the nodes first appear. */
function groupBy(procedures: PublicProcedure[], key: 'category' | 'group') {
  const parts = new Map<string, { node: Node; items: PublicProcedure[] }>();
  for (const procedure of procedures) {
    const node = procedure[key];
    const part = parts.get(node.id) ?? { node, items: [] };
    part.items.push(procedure);
    parts.set(node.id, part);
  }
  return [...parts.values()];
}

export interface BusinessServicesProps {
  /** The current address of the business. */
  slug: string;
  procedures: PublicProcedure[];
  currency: Currency;
}

/**
 * Services by category and group. All of them are in the HTML; what does not match or waits for
 * "Show more" is only hidden, so that search engines read everything.
 */
export function BusinessServices({ slug, procedures, currency }: BusinessServicesProps) {
  const t = useTranslations('public_business');
  const locale = useLocale();
  const id = useId();
  const [search, setSearch] = useState('');
  const [category_id, setCategory] = useState('');
  const [expanded, setExpanded] = useState(false);

  const text = search.trim().toLocaleLowerCase();
  const isFiltered = Boolean(text || category_id);
  const categories = groupBy(procedures, 'category');
  const ordered = categories
    .flatMap(({ items }) => groupBy(items, 'group'))
    .flatMap((g) => g.items);
  const shown = new Set(
    isFiltered
      ? ordered.filter(
          ({ name, category }) =>
            name.toLocaleLowerCase().includes(text) &&
            (!category_id || category.id === category_id),
        )
      : expanded
        ? ordered
        : ordered.slice(0, VISIBLE),
  );
  const isHidden = (items: PublicProcedure[]) => !items.some((item) => shown.has(item));
  const rest = isFiltered ? 0 : ordered.length - shown.size;

  return (
    <section aria-labelledby={`${id}-title`} className="flex flex-col gap-4">
      <Typography variant="title-l" id={`${id}-title`}>
        {t('services')}
      </Typography>
      <Notice>
        {procedures.every(({ is_bookable }) => is_bookable) ? undefined : t('booked_directly')}
      </Notice>
      <div className="flex flex-col gap-4 sm:flex-row">
        <Input
          type="search"
          aria-label={t('search')}
          placeholder={t('search')}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          className="min-w-0 flex-1"
        />
        {categories.length > 1 ? (
          <Select
            aria-label={t('category')}
            options={[
              { value: '', label: t('all_categories') },
              ...categories.map(({ node }) => ({
                value: node.id,
                label: localizeName(node.name, locale),
              })),
            ]}
            value={category_id}
            onChange={setCategory}
            className="sm:w-60"
          />
        ) : null}
      </div>
      {categories.map(({ node, items }) => (
        <div key={node.id} hidden={isHidden(items)} className="flex flex-col gap-3">
          <Typography variant="title-m">{localizeName(node.name, locale)}</Typography>
          {groupBy(items, 'group').map((group) => (
            <div key={group.node.id} hidden={isHidden(group.items)}>
              <Typography variant="title-s" color="secondary">
                {localizeName(group.node.name, locale)}
              </Typography>
              <ul className="m-0 list-none p-0">
                {group.items.map((procedure) => (
                  <li
                    key={procedure.id}
                    hidden={!shown.has(procedure)}
                    className="border-b border-border py-4 last:border-b-0"
                  >
                    <Service slug={slug} procedure={procedure} currency={currency} />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      ))}
      {isFiltered && !shown.size ? (
        <div className="flex flex-col items-start gap-4">
          <p role="status" className="m-0">
            {t('nothing_found')}
          </p>
          <Button
            variant="primary-outline"
            onClick={() => {
              setSearch('');
              setCategory('');
            }}
          >
            {t('clear')}
          </Button>
        </div>
      ) : null}
      {rest > 0 ? (
        <Button variant="primary-outline" onClick={() => setExpanded(true)}>
          {t('show_more', { count: rest })}
        </Button>
      ) : null}
    </section>
  );
}

const PREVIEW = 'size-16 rounded-lg';

function Service({
  slug,
  procedure,
  currency,
}: {
  slug: string;
  procedure: PublicProcedure;
  currency: Currency;
}) {
  const t = useTranslations('public_business');
  const { duration, price } = useProcedureText(currency);
  const { name } = procedure;
  const { images, open, viewer } = useImageViewer(procedure.images, name);

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
      {images.length ? (
        <ul className="m-0 flex shrink-0 list-none gap-2 p-0">
          {images.map(({ id, src }, index) => (
            <li key={id}>
              <button
                type="button"
                aria-label={t('service_image', { name, number: index + 1 })}
                onClick={() => open(index)}
                className="block cursor-pointer rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <CoverImage src={src} name={name} className={PREVIEW} />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <CoverImage src={null} name={name} className={`shrink-0 ${PREVIEW}`} />
      )}
      <div className="min-w-0 flex-1">
        <p className="m-0 font-semibold break-words">{name}</p>
        <p className="m-0 text-sm text-text-secondary">{duration(procedure.duration_min)}</p>
      </div>
      <div className="flex shrink-0 items-center justify-between gap-4">
        <span className="font-semibold">{price(procedure)}</span>
        {procedure.is_bookable ? (
          <Link
            href={{
              pathname: '/business/[slug]/book/[procedure_id]',
              params: { slug, procedure_id: procedure.id },
            }}
            aria-label={t('book_service', { name })}
            className="inline-flex h-10 items-center rounded-lg bg-primary px-4 text-sm text-white transition-colors duration-200 hover:bg-primary-700 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            {t('book')}
          </Link>
        ) : null}
      </div>
      <ImageViewer {...viewer} />
    </div>
  );
}
