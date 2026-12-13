import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Button, type ButtonSize, type ButtonVariant } from './Button';

describe('Button', () => {
  it('renders children and handles clicks', async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Save</Button>);
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('defaults to primary-bold and type="button"', () => {
    render(<Button>Save</Button>);
    const button = screen.getByRole('button');
    expect(button).toHaveClass('bg-primary', 'text-white');
    expect(button).toHaveAttribute('type', 'button');
  });

  it.each<[ButtonVariant, string[]]>([
    ['primary-bold', ['bg-primary', 'text-white']],
    ['secondary-bold', ['bg-secondary', 'text-white']],
    ['primary-outline', ['border-primary', 'text-primary', 'bg-transparent']],
    ['secondary-outline', ['border-secondary', 'text-secondary', 'bg-transparent']],
    ['destructive-bold', ['bg-danger', 'text-white']],
    ['destructive-outline', ['border-danger', 'text-danger', 'bg-transparent']],
    ['ghost', ['border-transparent', 'bg-transparent', 'text-text-primary']],
  ])('applies token classes for %s', (variant, classes) => {
    render(<Button variant={variant}>Label</Button>);
    expect(screen.getByRole('button')).toHaveClass(...classes);
  });

  it('defaults to size m and is inline', () => {
    render(<Button>Save</Button>);
    const button = screen.getByRole('button');
    expect(button).toHaveClass('h-10', 'px-4', 'text-sm', 'inline-flex');
    expect(button).not.toHaveClass('w-full');
  });

  it.each<[ButtonSize, string[]]>([
    ['s', ['h-8', 'px-3', 'text-xs']],
    ['m', ['h-10', 'px-4', 'text-sm']],
    ['l', ['h-12', 'px-6', 'text-base']],
  ])('applies size %s', (size, classes) => {
    render(<Button size={size}>Label</Button>);
    expect(screen.getByRole('button')).toHaveClass(...classes);
  });

  it('takes the full container width with full', () => {
    render(<Button full>Label</Button>);
    const button = screen.getByRole('button');
    expect(button).toHaveClass('flex', 'w-full');
    expect(button).not.toHaveClass('inline-flex');
  });

  it('merges a custom className', () => {
    render(<Button className="w-full">Save</Button>);
    expect(screen.getByRole('button')).toHaveClass('w-full');
  });

  it.each<ButtonVariant>([
    'primary-bold',
    'secondary-bold',
    'primary-outline',
    'secondary-outline',
    'destructive-bold',
    'destructive-outline',
    'ghost',
  ])('uses the same muted disabled style for %s', (variant) => {
    render(
      <Button variant={variant} disabled>
        Label
      </Button>,
    );
    const button = screen.getByRole('button');
    expect(button).toBeDisabled();
    expect(button).toHaveClass('bg-disabled', 'text-disabled-text');
    expect(button.className).not.toMatch(/hover:|bg-primary|bg-secondary|bg-danger|border-primary|border-secondary|border-danger/);
  });

  it('does not fire when disabled', async () => {
    const onClick = vi.fn();
    render(
      <Button disabled onClick={onClick}>
        Save
      </Button>,
    );
    await userEvent.click(screen.getByRole('button'));
    expect(onClick).not.toHaveBeenCalled();
  });
});
