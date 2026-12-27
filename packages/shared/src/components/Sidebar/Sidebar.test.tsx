import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Sidebar, type SidebarItem } from './Sidebar';

const items: SidebarItem[] = [
  { key: 'profile', label: 'Profile', href: '/profile' },
  { key: 'calendar', label: 'Calendar', href: '/profile/calendar', active: true },
];

const props = { items, label: 'Main menu', closeLabel: 'Close menu' };

describe('Sidebar', () => {
  it('renders a labelled nav with links', () => {
    render(<Sidebar {...props} />);
    expect(screen.getByRole('navigation', { name: 'Main menu' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Profile' })).toHaveAttribute('href', '/profile');
  });

  it('marks the active item with aria-current and primary tokens', () => {
    render(<Sidebar {...props} />);
    const active = screen.getByRole('link', { name: 'Calendar' });
    expect(active).toHaveAttribute('aria-current', 'page');
    expect(active).toHaveClass('border-primary', 'text-primary');
    expect(screen.getByRole('link', { name: 'Profile' })).not.toHaveAttribute('aria-current');
  });

  it('is an off-canvas drawer below lg and fixed from lg up', () => {
    const { rerender } = render(<Sidebar {...props} />);
    const nav = screen.getByRole('navigation');
    expect(nav).toHaveClass('-translate-x-full', 'max-lg:invisible', 'lg:translate-x-0');
    rerender(<Sidebar {...props} open />);
    expect(nav).toHaveClass('translate-x-0');
    expect(nav).not.toHaveClass('-translate-x-full');
    // Closed, its links must not take the keyboard focus.
    expect(nav).not.toHaveClass('max-lg:invisible');
  });

  it('closes via close button, backdrop and link click', async () => {
    const onClose = vi.fn();
    render(<Sidebar {...props} open onClose={onClose} />);
    await userEvent.click(screen.getByRole('button', { name: 'Close menu' }));
    await userEvent.click(screen.getByTestId('sidebar-backdrop'));
    await userEvent.click(screen.getByRole('link', { name: 'Profile' }));
    expect(onClose).toHaveBeenCalledTimes(3);
  });

  it('renders icons, header and a custom link component', () => {
    const Custom = vi.fn(({ children, href, className }) => (
      <a data-custom href={href} className={className}>
        {children}
      </a>
    ));
    render(
      <Sidebar
        {...props}
        header={<div>Mini calendar</div>}
        linkComponent={Custom}
        items={[{ key: 'a', label: 'A', href: '/a', icon: <i data-testid="icon" /> }]}
      />,
    );
    expect(screen.getByText('Mini calendar')).toBeInTheDocument();
    expect(screen.getByTestId('icon')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'A' })).toHaveAttribute('data-custom');
  });
});
