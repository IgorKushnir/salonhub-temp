import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Panel } from './Panel';

describe('Panel', () => {
  it('shows the heading, the actions and the content', () => {
    render(
      <Panel title="Trend" actions={<button type="button">Visits</button>}>
        Chart
      </Panel>,
    );
    expect(screen.getByRole('heading', { name: 'Trend' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Visits' })).toBeInTheDocument();
    expect(screen.getByText('Chart')).toBeInTheDocument();
  });
});
