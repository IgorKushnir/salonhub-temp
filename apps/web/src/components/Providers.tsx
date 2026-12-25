'use client';

import { ApiProvider } from '@salonhub/shared/queries';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useEffect, useState, type ReactNode } from 'react';
import { apiClient } from '@/lib/api';
import { useSignedIn } from '@/lib/session';

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () => new QueryClient({ defaultOptions: { queries: { staleTime: 60_000, retry: 1 } } }),
  );

  const signedIn = useSignedIn();
  useEffect(() => {
    // Whatever ended the session, the next person must not see the data of this one.
    if (signedIn === false) queryClient.removeQueries();
  }, [signedIn, queryClient]);

  return (
    <QueryClientProvider client={queryClient}>
      <ApiProvider client={apiClient}>{children}</ApiProvider>
    </QueryClientProvider>
  );
}
