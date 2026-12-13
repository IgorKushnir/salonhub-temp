import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Checkbox } from './Checkbox';

describe('Checkbox', () => {
  it('renders a labelled checkbox and reports the new value', async () => {
    const onChange = vi.fn();
    render(
      <Checkbox checked={false} onChange={onChange}>
        Nails
      </Checkbox>,
    );
    await userEvent.click(screen.getByRole('checkbox', { name: 'Nails' }));
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it('reflects checked state', () => {
    render(
      <Checkbox checked onChange={() => {}}>
        Nails
      </Checkbox>,
    );
    expect(screen.getByRole('checkbox')).toBeChecked();
  });

  it('supports the indeterminate state', () => {
    render(
      <Checkbox checked={false} indeterminate onChange={() => {}}>
        Nails
      </Checkbox>,
    );
    expect(screen.getByRole('checkbox')).toBePartiallyChecked();
  });

  it('does not fire when disabled', async () => {
    const onChange = vi.fn();
    render(
      <Checkbox checked={false} disabled onChange={onChange}>
        Nails
      </Checkbox>,
    );
    await userEvent.click(screen.getByRole('checkbox'));
    expect(onChange).not.toHaveBeenCalled();
  });

  it('forwards extra props to the input', () => {
    render(
      <Checkbox checked={false} onChange={() => {}} data-option>
        Nails
      </Checkbox>,
    );
    expect(screen.getByRole('checkbox')).toHaveAttribute('data-option');
  });
});
