export interface RatingProps {
  /** From 0 to 5; a part of a star is filled in proportion. */
  value: number;
  /** What the stars mean, for screen readers, for example "4.8 of 5". */
  label: string;
  className?: string;
}

const STARS = [0, 1, 2, 3, 4];

function Stars({ className }: { className: string }) {
  return (
    <span className={`flex ${className}`}>
      {STARS.map((star) => (
        <svg key={star} viewBox="0 0 20 20" fill="currentColor" className="size-4 shrink-0">
          <path d="m10 1.6 2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8L1.6 7.7l5.8-.8Z" />
        </svg>
      ))}
    </span>
  );
}

/** Five stars, filled up to the rating. */
export function Rating({ value, label, className = '' }: RatingProps) {
  const filled = Math.min(Math.max(value, 0), 5) * 20;
  return (
    <span role="img" aria-label={label} className={`relative inline-flex ${className}`}>
      <Stars className="text-disabled" />
      <span
        data-testid="filled"
        className="absolute inset-y-0 left-0 overflow-hidden"
        style={{ width: `${filled}%` }}
      >
        <Stars className="text-rating" />
      </span>
    </span>
  );
}
