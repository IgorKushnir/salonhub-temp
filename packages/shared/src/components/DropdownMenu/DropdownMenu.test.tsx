import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { DropdownMenu, type DropdownMenuItem, type DropdownMenuLinkProps } from './DropdownMenu';

const onLogout = vi.fn();
const items: DropdownMenuItem[] = [
  { key: 'settings', label: 'Settings', href: '/settings' },
  { key: 'logout', label: 'Log out', onSelect: onLogout },
  { key: 'delete', label: 'Delete account', danger: true, onSelect: () => {} },
];

const setup = () => render(<DropdownMenu trigger="Profile" items={items} />);

describe('DropdownMenu', () => {
  it('is closed by default and toggles from the trigger', async () => {
    setup();
    const trigger = screen.getByRole('button', { name: /Profile/ });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    await userEvent.click(trigger);
    expect(screen.getByRole('menu')).toBeInTheDocument();
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    await userEvent.click(trigger);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('renders links and buttons as menu items', async () => {
    setup();
    await userEvent.click(screen.getByRole('button', { name: /Profile/ }));
    expect(screen.getAllByRole('menuitem')).toHaveLength(3);
    expect(screen.getByRole('menuitem', { name: 'Settings' })).toHaveAttribute('href', '/settings');
  });

  it('calls onSelect and closes', async () => {
    setup();
    await userEvent.click(screen.getByRole('button', { name: /Profile/ }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'Log out' }));
    expect(onLogout).toHaveBeenCalledOnce();
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('closes on outside click and Escape', async () => {
    render(
      <div>
        <span>outside</span>
        <DropdownMenu trigger="Profile" items={items} />
      </div>,
    );
    const trigger = screen.getByRole('button', { name: /Profile/ });
    await userEvent.click(trigger);
    await userEvent.click(screen.getByText('outside'));
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();

    await userEvent.click(trigger);
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it('moves focus with arrow keys', async () => {
    setup();
    await userEvent.click(screen.getByRole('button', { name: /Profile/ }));
    await userEvent.keyboard('{ArrowDown}');
    expect(screen.getByRole('menuitem', { name: 'Settings' })).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}');
    expect(screen.getByRole('menuitem', { name: 'Log out' })).toHaveFocus();
    await userEvent.keyboard('{ArrowUp}{ArrowUp}');
    expect(screen.getByRole('menuitem', { name: 'Delete account' })).toHaveFocus();
  });

  it('uses danger token for destructive items and aligns to the end by default', async () => {
    setup();
    await userEvent.click(screen.getByRole('button', { name: /Profile/ }));
    expect(screen.getByRole('menuitem', { name: 'Delete account' })).toHaveClass('text-danger');
    expect(screen.getByRole('menu')).toHaveClass('right-0');
  });

  it('marks the current choice and can do without a chevron', async () => {
    const { container } = render(
      <DropdownMenu
        trigger="P"
        chevron={false}
        items={[{ key: 'en', label: 'English', active: true }]}
      />,
    );
    expect(container.querySelector('svg')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button'));
    expect(screen.getByRole('menuitem', { name: 'English' })).toHaveAttribute(
      'aria-current',
      'true',
    );
  });

  it('supports start alignment and a custom link component', async () => {
    const Custom = ({ children, href, className, onClick, role }: DropdownMenuLinkProps) => (
      <a data-custom role={role} href={href} className={className} onClick={onClick}>
        {children}
      </a>
    );
    render(<DropdownMenu trigger="P" align="start" items={items} linkComponent={Custom} />);
    await userEvent.click(screen.getByRole('button'));
    expect(screen.getByRole('menu')).toHaveClass('left-0');
    expect(screen.getByRole('menuitem', { name: 'Settings' })).toHaveAttribute('data-custom');
  });
});
