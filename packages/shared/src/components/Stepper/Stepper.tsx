export interface StepperStep {
  key: string;
  label: string;
}

export interface StepperProps {
  steps: StepperStep[];
  /** Key of the active step. Earlier steps are completed, later ones are upcoming. */
  current: string;
  /** Screen-reader text for completed steps (e.g. "Completed"). */
  completeLabel?: string;
  'aria-label'?: string;
  className?: string;
}

type Status = 'complete' | 'current' | 'upcoming';

function StepIcon({ status }: { status: Status }) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className="size-4 shrink-0">
      {status === 'complete' ? (
        <>
          <circle cx="8" cy="8" r="7.5" className="fill-primary" />
          <path d="M4.8 8.2l2.2 2.2 4.2-4.6" fill="none" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </>
      ) : status === 'current' ? (
        <>
          <circle cx="8" cy="8" r="7" fill="none" strokeWidth="1.5" className="stroke-primary" />
          <circle cx="8" cy="8" r="3.5" className="fill-primary" />
        </>
      ) : (
        <circle cx="8" cy="8" r="7" fill="none" strokeWidth="1.5" className="stroke-text-muted" />
      )}
    </svg>
  );
}

/** Horizontal progress steps with connectors. Wraps onto several lines on narrow screens. */
export function Stepper({ steps, current, completeLabel, className = '', ...rest }: StepperProps) {
  const currentIndex = steps.findIndex((s) => s.key === current);

  return (
    <ol aria-label={rest['aria-label']} className={`m-0 flex list-none flex-wrap items-center gap-x-2 gap-y-2 p-0 ${className}`}>
      {steps.map((step, i) => {
        const status: Status = i < currentIndex ? 'complete' : i === currentIndex ? 'current' : 'upcoming';
        const isLast = i === steps.length - 1;
        return (
          <li
            key={step.key}
            data-status={status}
            aria-current={status === 'current' ? 'step' : undefined}
            className={`flex items-center gap-2 text-sm ${status === 'upcoming' ? 'text-text-muted' : 'text-text-primary'} ${
              isLast ? '' : 'after:ml-0 after:h-px after:w-3 after:bg-border after:content-[\'\']'
            }`}
          >
            <StepIcon status={status} />
            <span>{step.label}</span>
            {status === 'complete' && completeLabel ? <span className="sr-only">{completeLabel}</span> : null}
          </li>
        );
      })}
    </ol>
  );
}
