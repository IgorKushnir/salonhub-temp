import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { MenuPanel } from './MenuPanel';

describe('MenuPanel', () => {
  it('renders the title, a card per group and links or buttons', async () => {
    const onSelect = vi.fn();
    render(
      <MenuPanel
        title="For clients"
        groups={[
          [{ key: 'add', label: 'Add a business', href: '/new' }],
          [],
          [{ key: 'language', label: 'Language', onSelect }],
        ]}
      />,
    );
    expect(screen.getByText('For clients')).toBeInTheDocument();
    expect(screen.getAllByRole('list')).toHaveLength(2);
    expect(screen.getByRole('link', { name: 'Add a business' })).toHaveAttribute('href', '/new');
    await userEvent.click(screen.getByRole('button', { name: 'Language' }));
    expect(onSelect).toHaveBeenCalledOnce();
  });

  it('marks the chosen row', () => {
    render(
      <MenuPanel
        groups={[
          [
            { key: 'en', label: 'English', href: '/en', checked: true },
            { key: 'ua', label: 'Українська', href: '/ua', checked: false },
          ],
        ]}
      />,
    );
    expect(screen.getByRole('link', { name: 'English' })).toHaveAttribute('aria-current', 'true');
    expect(screen.getByRole('link', { name: 'Українська' })).not.toHaveAttribute('aria-current');
  });
});
