import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { InfoCard, type InfoCardLinkProps } from './InfoCard';

describe('InfoCard', () => {
  it('renders title, icon and description as static content by default', () => {
    render(
      <InfoCard title="Business data" icon={<i data-testid="icon" />}>
        Edit name and contacts
      </InfoCard>,
    );
    expect(screen.getByText('Business data')).toHaveClass('font-semibold');
    expect(screen.getByText('Edit name and contacts')).toBeInTheDocument();
    expect(screen.getByTestId('icon')).toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('uses card tokens', () => {
    const { container } = render(<InfoCard title="T" />);
    expect(container.firstElementChild).toHaveClass('rounded-xl', 'border-border', 'bg-white', 'p-6');
  });

  it('becomes a link with href', () => {
    render(
      <InfoCard title="Location" href="/profile/location">
        Add address
      </InfoCard>,
    );
    const link = screen.getByRole('link', { name: /Location/ });
    expect(link).toHaveAttribute('href', '/profile/location');
    expect(link).toHaveClass('cursor-pointer');
  });

  it('supports a custom link component', () => {
    const Custom = ({ href, className, children }: InfoCardLinkProps) => (
      <a data-custom href={href} className={className}>
        {children}
      </a>
    );
    render(<InfoCard title="Media" href="/media" linkComponent={Custom} />);
    expect(screen.getByRole('link')).toHaveAttribute('data-custom');
  });

  it('passes an address of any type to the link component', () => {
    type Href = { pathname: string; id: string };
    const Custom = ({ href, children }: InfoCardLinkProps<Href>) => (
      <a href={href.pathname + href.id}>{children}</a>
    );
    render(<InfoCard title="Info" href={{ pathname: '/b/', id: '1' }} linkComponent={Custom} />);
    expect(screen.getByRole('link')).toHaveAttribute('href', '/b/1');
  });

  it('becomes a button with onClick', async () => {
    const onClick = vi.fn();
    render(<InfoCard title="Hours" onClick={onClick} />);
    await userEvent.click(screen.getByRole('button', { name: /Hours/ }));
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('prefers href over onClick', () => {
    render(<InfoCard title="Both" href="/x" onClick={() => {}} />);
    expect(screen.getByRole('link')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
