'use client';

import { ApiProvider } from '@salonhub/shared/queries';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { apiClient } from '@/lib/api';
import { useSignedIn } from '@/lib/session';
import { Toasts } from './Toasts';

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () => new QueryClient({ defaultOptions: { queries: { staleTime: 60_000, retry: 1 } } }),
  );

  const signedIn = useSignedIn();
  const hadSession = useRef(false);
  useEffect(() => {
    // Whatever ended the session, the next person must not see the data of this one. A visitor
    // without a session has nothing to forget: it would only break the requests of the open page.
    if (signedIn === false && hadSession.current) {
      queryClient.removeQueries({ predicate: ({ meta }) => !meta?.is_public });
    }
    hadSession.current = signedIn === true;
  }, [signedIn, queryClient]);

  return (
    <QueryClientProvider client={queryClient}>
      <ApiProvider client={apiClient}>
        <Toasts>{children}</Toasts>
      </ApiProvider>
    </QueryClientProvider>
  );
}
