import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { SideMenu } from './SideMenu';

describe('SideMenu', () => {
  it('opens and closes the drawer', async () => {
    render(
      <SideMenu
        label="Sections"
        openLabel="Menu"
        closeLabel="Close"
        items={[{ key: 'a', label: 'Calendar', href: '/calendar', active: true }]}
      />,
    );
    const nav = screen.getByRole('navigation', { name: 'Sections' });
    expect(screen.getByRole('link', { name: 'Calendar' })).toHaveAttribute('aria-current', 'page');
    await userEvent.click(screen.getByRole('button', { name: 'Menu' }));
    expect(nav).toHaveAttribute('data-open', 'true');
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(nav).toHaveAttribute('data-open', 'false');
  });
});
