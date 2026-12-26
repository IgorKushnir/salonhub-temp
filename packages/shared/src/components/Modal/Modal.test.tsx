import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Modal } from './Modal';

const props = { title: 'Edit visit', closeLabel: 'Close' };

describe('Modal', () => {
  it('lets the page scroll again after two dialogs close at the same time', () => {
    const { unmount } = render(
      <>
        <Modal open onClose={() => {}} {...props} />
        <Modal open onClose={() => {}} title="Discard changes?" closeLabel="Close" />
      </>,
    );
    expect(document.body.style.overflow).toBe('hidden');
    unmount();
    expect(document.body.style.overflow).toBe('');
  });

  it('renders nothing when closed', () => {
    render(<Modal open={false} onClose={() => {}} {...props} />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('renders a labelled modal dialog in a portal with title, status, body and footer', () => {
    const { container } = render(
      <Modal open onClose={() => {}} {...props} status={<span>Booked</span>} footer={<button>Save</button>}>
        Body text
      </Modal>,
    );
    const dialog = screen.getByRole('dialog', { name: 'Edit visit' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(container).not.toContainElement(dialog);
    expect(screen.getByText('Booked')).toBeInTheDocument();
    expect(screen.getByText('Body text')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument();
  });

  it('uses the medium width by default and the small one on request', () => {
    const { rerender } = render(<Modal open onClose={() => {}} {...props} />);
    expect(screen.getByRole('dialog')).toHaveClass('sm:max-w-154');
    rerender(<Modal open onClose={() => {}} size="s" {...props} />);
    expect(screen.getByRole('dialog')).toHaveClass('sm:max-w-110');
  });

  it('closes with the close button', async () => {
    const onClose = vi.fn();
    render(<Modal open onClose={onClose} {...props} />);
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('closes on Escape', async () => {
    const onClose = vi.fn();
    render(<Modal open onClose={onClose} {...props} />);
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('closes on backdrop click but not on clicks inside the dialog', async () => {
    const onClose = vi.fn();
    render(
      <Modal open onClose={onClose} {...props}>
        <p>inside</p>
      </Modal>,
    );
    await userEvent.click(screen.getByText('inside'));
    expect(onClose).not.toHaveBeenCalled();
    await userEvent.click(screen.getByTestId('modal-backdrop'));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('can ignore backdrop clicks', async () => {
    const onClose = vi.fn();
    render(<Modal open onClose={onClose} closeOnBackdrop={false} {...props} />);
    await userEvent.click(screen.getByTestId('modal-backdrop'));
    expect(onClose).not.toHaveBeenCalled();
  });

  it('locks page scroll while open and restores it', () => {
    const { rerender } = render(<Modal open onClose={() => {}} {...props} />);
    expect(document.body.style.overflow).toBe('hidden');
    rerender(<Modal open={false} onClose={() => {}} {...props} />);
    expect(document.body.style.overflow).toBe('');
  });

  it('moves focus into the dialog, keeps Tab inside, and restores focus on close', async () => {
    function Harness({ open }: { open: boolean }) {
      return (
        <>
          <button>opener</button>
          <Modal open={open} onClose={() => {}} {...props} footer={<button>Save</button>}>
            <input aria-label="name" />
          </Modal>
        </>
      );
    }
    const { rerender } = render(<Harness open={false} />);
    const opener = screen.getByRole('button', { name: 'opener' });
    opener.focus();
    rerender(<Harness open />);
    expect(screen.getByRole('dialog')).toHaveFocus();
    // close button -> input -> Save -> wraps to close button
    await userEvent.tab();
    expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus();
    await userEvent.tab();
    await userEvent.tab();
    expect(screen.getByRole('button', { name: 'Save' })).toHaveFocus();
    await userEvent.tab();
    expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus();
    await userEvent.tab({ shift: true });
    expect(screen.getByRole('button', { name: 'Save' })).toHaveFocus();
    rerender(<Harness open={false} />);
    expect(opener).toHaveFocus();
  });

  it('focuses the element marked data-autofocus', () => {
    render(
      <Modal open onClose={() => {}} {...props}>
        <input aria-label="name" data-autofocus />
      </Modal>,
    );
    expect(screen.getByRole('textbox', { name: 'name' })).toHaveFocus();
  });
});
