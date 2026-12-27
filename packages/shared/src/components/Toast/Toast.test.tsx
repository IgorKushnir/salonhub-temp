import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Modal } from '../Modal';
import { ToastProvider, useToast, type Toaster } from './Toast';

let toaster: Toaster;
function Probe() {
  toaster = useToast();
  return null;
}

const open = () =>
  render(
    <ToastProvider closeLabel="Close">
      <Probe />
    </ToastProvider>,
  );
const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));
const show = (tone: keyof Toaster, text: string) => act(() => toaster[tone](text));
const toastOf = (text: string) => screen.getByText(text).parentElement!;

describe('ToastProvider', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('is placed below the header and above dialogs', () => {
    open();
    expect(screen.getByTestId('toasts-error').parentElement).toHaveClass('fixed', 'top-24', 'right-4', 'z-60');
  });

  it('has a polite and an assertive live region before any toast', () => {
    open();
    expect(screen.getByTestId('toasts-success')).toHaveAttribute('aria-live', 'polite');
    expect(screen.getByTestId('toasts-error')).toHaveAttribute('aria-live', 'assertive');
  });

  it('keeps the empty live regions in the accessibility tree', () => {
    open();
    // `display: none` takes them out of it, and then the first toast is not announced.
    for (const tone of ['success', 'error']) {
      expect(screen.getByTestId(`toasts-${tone}`).className).not.toContain('hidden');
    }
  });

  it('leaves the focus in the dialog when a toast over it is clicked and closed', async () => {
    vi.useRealTimers();
    const onClose = vi.fn();
    render(
      <ToastProvider closeLabel="Close notification">
        <Probe />
        <Modal open onClose={onClose} title="Visit" closeLabel="Close">
          <input aria-label="name" data-autofocus />
        </Modal>
      </ToastProvider>,
    );
    show('error', 'Failed');
    await userEvent.click(screen.getByText('Failed'));
    expect(screen.getByRole('textbox')).toHaveFocus();
    await userEvent.click(screen.getByRole('button', { name: 'Close notification' }));
    expect(screen.getByRole('textbox')).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('puts each toast into the region of its tone and stacks them', () => {
    open();
    show('success', 'Saved');
    show('success', 'Deleted');
    show('error', 'Failed');
    expect(screen.getByTestId('toasts-success')).toHaveTextContent('SavedDeleted');
    expect(screen.getByTestId('toasts-error')).toHaveTextContent('Failed');
  });

  it('closes a success after 5 seconds and an error after 8', () => {
    open();
    show('success', 'Saved');
    show('error', 'Failed');
    wait(4999);
    expect(screen.getByText('Saved')).toBeInTheDocument();
    wait(1);
    expect(screen.queryByText('Saved')).not.toBeInTheDocument();
    wait(2999);
    expect(screen.getByText('Failed')).toBeInTheDocument();
    wait(1);
    expect(screen.queryByText('Failed')).not.toBeInTheDocument();
  });

  it('does not count the time while the pointer is on it', () => {
    open();
    show('success', 'Saved');
    wait(4000);
    fireEvent.mouseEnter(toastOf('Saved'));
    wait(60_000);
    fireEvent.mouseLeave(toastOf('Saved'));
    wait(999);
    expect(screen.getByText('Saved')).toBeInTheDocument();
    wait(1);
    expect(screen.queryByText('Saved')).not.toBeInTheDocument();
  });

  it('stays while the focus is in it, also when the pointer leaves', () => {
    open();
    show('success', 'Saved');
    fireEvent.focus(screen.getByRole('button', { name: 'Close' }));
    fireEvent.mouseEnter(toastOf('Saved'));
    fireEvent.mouseLeave(toastOf('Saved'));
    wait(60_000);
    expect(screen.getByText('Saved')).toBeInTheDocument();
  });

  it('closes only the toast whose button is pressed', () => {
    open();
    show('success', 'Saved');
    show('success', 'Deleted');
    fireEvent.click(screen.getAllByRole('button', { name: 'Close' })[0]!);
    expect(screen.queryByText('Saved')).not.toBeInTheDocument();
    expect(screen.getByText('Deleted')).toBeInTheDocument();
  });

  it('can be closed over a dialog, which stays open', () => {
    const onClose = vi.fn();
    render(
      <ToastProvider closeLabel="Close notification">
        <Probe />
        <Modal open onClose={onClose} title="Visit" closeLabel="Close">
          form
        </Modal>
      </ToastProvider>,
    );
    show('error', 'Failed');
    const button = screen.getByRole('button', { name: 'Close notification' });
    fireEvent.mouseDown(button);
    fireEvent.click(button);
    expect(screen.queryByText('Failed')).not.toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('does not move the focus', () => {
    render(
      <ToastProvider closeLabel="Close">
        <Probe />
        <input aria-label="name" />
      </ToastProvider>,
    );
    screen.getByRole('textbox').focus();
    show('error', 'Failed');
    expect(screen.getByRole('textbox')).toHaveFocus();
  });

  it('is required by useToast', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<Probe />)).toThrow('ToastProvider');
    vi.restoreAllMocks();
  });
});
