import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ConfirmModal } from './ConfirmModal';

const props = {
  title: 'Cancel visit?',
  description: 'The client will be notified.',
  confirmLabel: 'Cancel visit',
  cancelLabel: 'Keep',
  closeLabel: 'Close',
};

describe('ConfirmModal', () => {
  it('shows title, description and both actions', () => {
    render(<ConfirmModal open onClose={() => {}} onConfirm={() => {}} {...props} />);
    expect(screen.getByRole('dialog', { name: 'Cancel visit?' })).toBeInTheDocument();
    expect(screen.getByText('The client will be notified.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Keep' })).toBeInTheDocument();
  });

  it('calls onConfirm and onClose from the matching buttons', async () => {
    const onConfirm = vi.fn();
    const onClose = vi.fn();
    render(<ConfirmModal open onClose={onClose} onConfirm={onConfirm} {...props} />);
    await userEvent.click(screen.getByRole('button', { name: 'Cancel visit' }));
    expect(onConfirm).toHaveBeenCalledOnce();
    await userEvent.click(screen.getByRole('button', { name: 'Keep' }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('focuses the safe (cancel) action first', () => {
    render(<ConfirmModal open onClose={() => {}} onConfirm={() => {}} {...props} />);
    expect(screen.getByRole('button', { name: 'Keep' })).toHaveFocus();
  });

  it('uses primary buttons by default and destructive ones when asked', () => {
    const { rerender } = render(<ConfirmModal open onClose={() => {}} onConfirm={() => {}} {...props} />);
    expect(screen.getByRole('button', { name: 'Cancel visit' })).toHaveClass('bg-primary');
    rerender(<ConfirmModal open destructive onClose={() => {}} onConfirm={() => {}} {...props} />);
    expect(screen.getByRole('button', { name: 'Cancel visit' })).toHaveClass('bg-danger');
    expect(screen.getByRole('button', { name: 'Keep' })).toHaveClass('border-danger');
  });

  it('disables the actions while loading', () => {
    render(<ConfirmModal open loading onClose={() => {}} onConfirm={() => {}} {...props} />);
    expect(screen.getByRole('button', { name: 'Cancel visit' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Keep' })).toBeDisabled();
  });
});
