'use client';

import { useEffect, useState } from 'react';

/** The value after it has not changed for a while, for searches while the user types. */
export function useDebounced<T>(value: T, delay_ms = 300): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delay_ms);
    return () => clearTimeout(timer);
  }, [value, delay_ms]);
  return settled;
}
