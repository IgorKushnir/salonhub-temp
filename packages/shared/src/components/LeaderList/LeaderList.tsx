import { Avatar } from '../Avatar';

export interface LeaderListItem {
  key: string;
  name: string;
  /** A line under the name, e.g. the number of visits. */
  detail?: string;
  /** Shown at the end of the row, already formatted. */
  value: string;
}

export interface LeaderListProps {
  /** Best first. */
  items: LeaderListItem[];
  /** Text shown when there are no items. */
  emptyLabel: string;
  className?: string;
}

/** Ranked people with a number each (e.g. top employees). */
export function LeaderList({ items, emptyLabel, className = '' }: LeaderListProps) {
  if (!items.length) return <p className="m-0 text-sm text-text-secondary">{emptyLabel}</p>;

  return (
    <ol className={`m-0 flex list-none flex-col gap-3 p-0 ${className}`}>
      {items.map((item) => (
        <li key={item.key} className="flex items-center gap-3">
          <Avatar name={item.name} />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-sm break-words text-text-primary">{item.name}</span>
            {item.detail ? <span className="text-xs text-text-secondary">{item.detail}</span> : null}
          </span>
          <span className="text-right text-sm text-text-primary">{item.value}</span>
        </li>
      ))}
    </ol>
  );
}
