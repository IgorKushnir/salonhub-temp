import { useApi } from '@salonhub/shared/queries';
import { useQueryClient } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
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
});
