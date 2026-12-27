'use client';

import type { MutateOptions, UseMutationResult } from '@tanstack/react-query';
import { useRef } from 'react';

/**
 * Sends one request at a time. `isPending` disables a button only with the next render, which can
 * be too late for the second press of a double click.
 */
export function useSingleRequest<Data, Input>({
  mutate,
}: Pick<UseMutationResult<Data, Error, Input>, 'mutate'>) {
  const is_running = useRef(false);
  return (input: Input, options: MutateOptions<Data, Error, Input> = {}) => {
    if (is_running.current) return;
    is_running.current = true;
    mutate(input, {
      ...options,
      onSettled: (...args) => {
        is_running.current = false;
        options.onSettled?.(...args);
      },
    });
  };
}
