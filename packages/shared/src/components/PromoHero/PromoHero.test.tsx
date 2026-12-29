import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PromoHero } from './PromoHero';

describe('PromoHero', () => {
  it('shows the headline of the page, the text and the action', () => {
    render(
      <PromoHero title="Grow" action={<a href="/new">Start</a>}>
        More clients
      </PromoHero>,
    );
    expect(screen.getByRole('heading', { level: 1, name: 'Grow' })).toBeInTheDocument();
    expect(screen.getByText('More clients')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Start' })).toBeInTheDocument();
  });
});
