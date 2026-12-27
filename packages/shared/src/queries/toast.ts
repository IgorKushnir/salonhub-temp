import type { ToastMeta } from '../types';

export type { ErrorToastOptions, ToastMeta } from '../types';

declare module '@tanstack/react-query' {
  interface Register {
    mutationMeta: ToastMeta;
  }
}
