import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Switch } from './Switch';

describe('Switch', () => {
  it('is a labelled switch and reports the new state', async () => {
    const onChange = vi.fn();
    render(
      <Switch checked={false} onChange={onChange}>
        Active
      </Switch>,
    );
    const control = screen.getByRole('switch', { name: 'Active' });
    expect(control).not.toBeChecked();
    await userEvent.click(control);
    expect(onChange).toHaveBeenCalledExactlyOnceWith(true);
    // Controlled: it moves only when the value changes.
    expect(control).not.toBeChecked();
  });

  it('works with the keyboard', async () => {
    const onChange = vi.fn();
    render(
      <Switch checked onChange={onChange}>
        Active
      </Switch>,
    );
    await userEvent.tab();
    await userEvent.keyboard(' ');
    expect(onChange).toHaveBeenCalledExactlyOnceWith(false);
  });

  it('can be disabled', async () => {
    const onChange = vi.fn();
    render(
      <Switch checked disabled onChange={onChange}>
        Active
      </Switch>,
    );
    await userEvent.click(screen.getByRole('switch'));
    expect(screen.getByRole('switch')).toBeChecked();
    expect(onChange).not.toHaveBeenCalled();
  });
});
