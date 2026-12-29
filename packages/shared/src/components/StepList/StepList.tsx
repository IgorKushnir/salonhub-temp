import { Typography } from '../Typography';

export interface Step {
  key: string;
  title: string;
  text: string;
}

export interface StepListProps {
  steps: Step[];
}

/** Things to do one after another, numbered. */
export function StepList({ steps }: StepListProps) {
  return (
    <ol className="m-0 flex list-none flex-col gap-6 p-0">
      {steps.map(({ key, title, text }, index) => (
        <li key={key} className="flex gap-4 rounded-xl border border-border bg-white p-6">
          <span
            aria-hidden="true"
            className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-title-m font-semibold text-white"
          >
            {index + 1}
          </span>
          <div className="flex flex-col gap-2">
            <Typography variant="title-m">{title}</Typography>
            <Typography variant="paragraph-m" color="secondary">
              {text}
            </Typography>
          </div>
        </li>
      ))}
    </ol>
  );
}
