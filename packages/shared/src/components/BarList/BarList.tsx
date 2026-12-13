export interface BarListItem {
  key: string;
  label: string;
  value: number;
}

export interface BarListProps {
  items: BarListItem[];
  /** Format the number shown at the end of each row. */
  formatValue?: (value: number) => string;
  /** Text shown when there are no items. */
  emptyLabel?: string;
  className?: string;
}

/** Ranked horizontal bars, scaled to the largest value (e.g. popular services). */
export function BarList({ items, formatValue = String, emptyLabel, className = '' }: BarListProps) {
  const max = Math.max(0, ...items.map((i) => i.value));

  if (!items.length) {
    return emptyLabel ? <p className="m-0 text-sm text-text-secondary">{emptyLabel}</p> : null;
  }

  return (
    <ul className={`m-0 flex list-none flex-col gap-3 p-0 ${className}`}>
      {items.map((item) => (
        <li key={item.key} className="flex flex-col gap-1">
          <span className="text-sm text-text-primary">{item.label}</span>
          <div className="flex items-center gap-3">
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-primary-100" aria-hidden="true">
              <div
                data-bar
                className="h-full rounded-full bg-primary"
                style={{ width: max > 0 ? `${(item.value / max) * 100}%` : '0%' }}
              />
            </div>
            <span className="min-w-4 text-right text-sm text-text-primary">{formatValue(item.value)}</span>
          </div>
        </li>
      ))}
    </ul>
  );
}
