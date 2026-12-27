export interface StatCardProps {
  label: string;
  /** Already formatted. */
  value: string;
  /** Change in whole percent. `null` when there is nothing to compare with. */
  change: number | null;
  /** Says what the change is compared with, for screen readers and as a tooltip. */
  changeLabel: string;
  /** Explains what is counted. */
  note?: string;
  className?: string;
}

const tone = (change: number) =>
  change > 0 ? 'text-success-700' : change < 0 ? 'text-danger-700' : 'text-text-secondary';

/** `+50%`, `−25%` or `0%`: the direction is read from the sign, not only from the colour. */
const percent = (change: number) =>
  `${change > 0 ? '+' : change < 0 ? '−' : ''}${Math.abs(change)}%`;

/** One total with its change against an earlier period. */
export function StatCard({ label, value, change, changeLabel, note, className = '' }: StatCardProps) {
  return (
    <div className={`min-w-0 rounded-xl bg-surface-muted p-4 ${className}`}>
      <h2 className="m-0 text-sm font-normal text-text-secondary">{label}</h2>
      <p className="m-0 mt-2 flex flex-wrap items-baseline gap-x-2">
        <span className="text-2xl font-semibold break-words text-text-primary">{value}</span>
        {change === null ? null : (
          <span title={changeLabel} className={`text-sm font-semibold ${tone(change)}`}>
            {percent(change)}
            <span className="sr-only"> {changeLabel}</span>
          </span>
        )}
      </p>
      {note ? <p className="m-0 mt-1 text-xs text-text-secondary">{note}</p> : null}
    </div>
  );
}
