import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PageActions, PageAside, PageSlotsContext } from './PageSlots';

describe('PageSlots', () => {
  it('leaves the actions in place on a page without a header for them', () => {
    render(
      <div data-testid="here">
        <PageActions>Save</PageActions>
        <PageAside>Calendar</PageAside>
      </div>,
    );
    expect(screen.getByTestId('here')).toHaveTextContent(/^Save$/);
  });

  it('moves the actions into the header', () => {
    const header = document.body.appendChild(document.createElement('div'));
    render(
      <PageSlotsContext value={{ actions: header }}>
        <PageActions>Save</PageActions>
      </PageSlotsContext>,
    );
    expect(header).toHaveTextContent('Save');
    header.remove();
  });
});
