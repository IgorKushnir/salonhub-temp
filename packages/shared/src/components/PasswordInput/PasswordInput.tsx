'use client';

import { useState } from 'react';
import { Input, type InputProps } from '../Input';

export interface PasswordInputProps extends Omit<InputProps, 'type' | 'endAdornment'> {
  /** Accessible names of the button that shows and hides the password. */
  showLabel: string;
  hideLabel: string;
}

/** Password field with a button that makes the text readable. */
export function PasswordInput({ showLabel, hideLabel, ...rest }: PasswordInputProps) {
  const [visible, setVisible] = useState(false);
  return (
    <Input
      autoComplete="current-password"
      {...rest}
      type={visible ? 'text' : 'password'}
      endAdornment={
        <button
          type="button"
          aria-label={visible ? hideLabel : showLabel}
          disabled={rest.disabled}
          onClick={() => setVisible(!visible)}
          className="flex size-8 cursor-pointer items-center justify-center rounded-md text-text-secondary transition-colors duration-200 hover:bg-primary-50 hover:text-primary focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-default"
        >
          <svg
            viewBox="0 0 24 24"
            aria-hidden="true"
            className="size-5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
          >
            <path
              d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"
              strokeLinejoin="round"
            />
            <circle cx="12" cy="12" r="3" />
            {visible ? <path d="M4 20L20 4" strokeLinecap="round" /> : null}
          </svg>
        </button>
      }
    />
  );
}
