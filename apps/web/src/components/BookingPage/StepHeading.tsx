'use client';

import { type ReactNode, useEffect, useRef } from 'react';

/** Heading of a step that replaces another one. It takes the focus, so the change is announced. */
export function StepHeading({
  as: Heading = 'h2',
  children,
}: {
  as?: 'h1' | 'h2';
  children: ReactNode;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  return (
    <Heading
      ref={heading}
      tabIndex={-1}
      className={`m-0 font-semibold text-text-primary outline-none ${Heading === 'h1' ? 'text-title-xl' : 'text-title-l'}`}
    >
      {children}
    </Heading>
  );
}
