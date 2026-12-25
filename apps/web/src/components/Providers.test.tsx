import { queryKeys, useApi } from '@salonhub/shared/queries';
import { useQueryClient } from '@tanstack/react-query';
import { act, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { clearTokens, storeTokens } from '@/lib/api';
import { authResult, user } from '@/test/render';
import { Providers } from './Providers';

function Probe() {
  useQueryClient();
  const api = useApi();
  return <p>{typeof api.get}</p>;
}

describe('Providers', () => {
  it('provides the query client and api client', () => {
    render(
      <Providers>
        <Probe />
      </Providers>,
    );
    expect(screen.getByText('function')).toBeInTheDocument();
  });

  it('forgets personal data when the session ends', () => {
    storeTokens(authResult.tokens);
    let queryClient: ReturnType<typeof useQueryClient> | undefined;
    function Capture() {
      queryClient = useQueryClient();
      return null;
    }
    render(
      <Providers>
        <Capture />
      </Providers>,
    );
    queryClient!.setQueryData(queryKeys.me, user);
    act(() => clearTokens());
    expect(queryClient!.getQueryData(queryKeys.me)).toBeUndefined();
  });
});
