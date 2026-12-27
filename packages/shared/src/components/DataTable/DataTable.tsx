'use client';

import type { MouseEvent, ReactNode } from 'react';
import { Select, type SelectOption } from '../Select';

export interface DataTableColumn<T> {
  key: string;
  label: string;
  cell: (row: T) => ReactNode;
  /** The part of a sort value before the hyphen, for example `date` of `date-desc`. */
  sortKey?: string;
  /** Direction after the first click on the header. */
  firstDirection?: 'asc' | 'desc';
}

export interface DataTableProps<T, S extends string> {
  'aria-label': string;
  /** The first column is the title of the card on a small screen. */
  columns: DataTableColumn<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  /** Makes the whole row clickable. The first column must offer the same as a link or button. */
  onRowClick?: (row: T) => void;
  /** Menu at the end of a row. */
  actions?: (row: T) => ReactNode;
  actionsLabel?: string;
  sort?: {
    /** `<sortKey>-asc` or `<sortKey>-desc`. */
    value: S;
    onChange: (value: S) => void;
    /** Used below the `lg` breakpoint, where there are no headers. */
    options: SelectOption<S>[];
    label: string;
  };
}

const CONTROLS = 'a, button, input, [role="menu"]';

/**
 * Table from the `lg` breakpoint, a list of cards below it. The roles are written out, because
 * browsers drop those of a table that is not displayed as one.
 */
export function DataTable<T, S extends string = string>({
  columns,
  rows,
  rowKey,
  onRowClick,
  actions,
  actionsLabel,
  sort,
  ...rest
}: DataTableProps<T, S>) {
  const [sortedBy, direction] = sort?.value.split('-') ?? [];

  const header = ({ key, label, sortKey, firstDirection = 'asc' }: DataTableColumn<T>) => {
    const className = 'px-4 py-2 text-sm font-medium text-text-secondary';
    if (!sort || !sortKey) {
      return (
        <th key={key} role="columnheader" scope="col" className={className}>
          {label}
        </th>
      );
    }
    const active = sortedBy === sortKey;
    const next = active ? (direction === 'asc' ? 'desc' : 'asc') : firstDirection;
    return (
      <th
        key={key}
        role="columnheader"
        scope="col"
        aria-sort={active ? (direction === 'asc' ? 'ascending' : 'descending') : 'none'}
        className={className}
      >
        <button
          type="button"
          onClick={() => sort.onChange(`${sortKey}-${next}` as S)}
          className="inline-flex cursor-pointer items-center gap-2 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          {label}
          <svg
            viewBox="0 0 10 12"
            aria-hidden="true"
            className="size-3 text-text-secondary"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            {!active || direction === 'asc' ? <path d="M2 4l3-3 3 3" /> : null}
            {!active || direction === 'desc' ? <path d="M2 8l3 3 3-3" /> : null}
          </svg>
        </button>
      </th>
    );
  };

  return (
    <div className="flex flex-col gap-4">
      {sort ? (
        <Select
          aria-label={sort.label}
          options={sort.options}
          value={sort.value}
          onChange={sort.onChange}
          className="lg:hidden"
        />
      ) : null}
      <table
        role="table"
        aria-label={rest['aria-label']}
        className="block w-full border-separate border-spacing-0 text-left text-base text-text-primary lg:table lg:border-spacing-y-2"
      >
        <thead role="rowgroup" className="hidden lg:table-header-group">
          <tr role="row">
            {columns.map(header)}
            {actions ? (
              <th role="columnheader" scope="col">
                <span className="sr-only">{actionsLabel}</span>
              </th>
            ) : null}
          </tr>
        </thead>
        <tbody role="rowgroup" className="flex flex-col gap-4 lg:table-row-group">
          {rows.map((row) => (
            <tr
              key={rowKey(row)}
              role="row"
              onClick={
                onRowClick &&
                ((event: MouseEvent) => {
                  if (!(event.target as Element).closest(CONTROLS)) onRowClick(row);
                })
              }
              className={`relative flex flex-col gap-2 rounded-xl border border-border bg-white p-4 transition-colors duration-200 lg:table-row ${
                onRowClick ? 'cursor-pointer hover:bg-primary-50 lg:hover:[&>td]:bg-primary-50' : ''
              }`}
            >
              {columns.map(({ key, label, cell }, index) => (
                <td
                  key={key}
                  role="cell"
                  className={`p-0 lg:table-cell lg:border-y lg:border-border lg:bg-white lg:px-4 lg:py-3 lg:align-middle lg:first:rounded-l-xl lg:first:border-l lg:last:rounded-r-xl lg:last:border-r ${
                    index
                      ? 'flex min-w-0 justify-between gap-4'
                      : `block font-semibold ${actions ? 'pr-16 lg:pr-4' : ''}`
                  }`}
                >
                  {index ? (
                    <span className="shrink-0 text-sm text-text-secondary lg:hidden">{label}</span>
                  ) : null}
                  <div className={`min-w-0 break-words ${index ? 'text-right lg:text-left' : ''}`}>
                    {cell(row)}
                  </div>
                </td>
              ))}
              {actions ? (
                <td
                  role="cell"
                  className="absolute top-4 right-4 p-0 lg:static lg:table-cell lg:rounded-r-xl lg:border-y lg:border-r lg:border-border lg:bg-white lg:px-4 lg:py-3 lg:text-right lg:align-middle"
                >
                  {actions(row)}
                </td>
              ) : null}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
