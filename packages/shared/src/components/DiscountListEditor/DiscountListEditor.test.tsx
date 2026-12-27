import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { DiscountListLabels } from './DiscountListEditor';
import { DiscountListEditor } from './DiscountListEditor';

const labels: DiscountListLabels = {
  name: 'Name',
  size: 'Size',
  type: 'Type',
  percent: '%',
  fixed: '₴',
  remove: 'Remove',
  add: 'Add discount',
  save: 'Save',
  saving: 'Saving…',
  empty: 'No discounts yet',
  nameInvalid: 'Enter a name',
  sizeInvalid: 'Enter a valid size',
  duplicate: 'This name is already used',
};

const initial = [{ name: 'New clients', type: 'PERCENT' as const, size: 20 }];

describe('DiscountListEditor', () => {
  it('shows the empty state when there are no discounts', () => {
    render(<DiscountListEditor initial={[]} onSave={vi.fn()} labels={labels} />);
    expect(screen.getByText('No discounts yet')).toBeInTheDocument();
  });

  it('shows the saved rows', () => {
    render(<DiscountListEditor initial={initial} onSave={vi.fn()} labels={labels} />);
    expect(screen.getByDisplayValue('New clients')).toBeInTheDocument();
    expect(screen.queryByText('No discounts yet')).not.toBeInTheDocument();
  });

  it('adds a row', () => {
    render(<DiscountListEditor initial={[]} onSave={vi.fn()} labels={labels} />);
    fireEvent.click(screen.getByRole('button', { name: 'Add discount' }));
    expect(screen.getAllByLabelText('Name')).toHaveLength(1);
  });

  it('removes a row', () => {
    render(<DiscountListEditor initial={initial} onSave={vi.fn()} labels={labels} />);
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
    expect(screen.queryByDisplayValue('New clients')).not.toBeInTheDocument();
  });

  it('saves the whole list once when it is valid', async () => {
    const onSave = vi.fn();
    render(<DiscountListEditor initial={initial} onSave={onSave} labels={labels} />);
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect(onSave).toHaveBeenCalledWith({ discounts: initial });
  });

  it('shows an error and saves nothing when a row is invalid', async () => {
    const onSave = vi.fn();
    render(<DiscountListEditor initial={[]} onSave={onSave} labels={labels} />);
    fireEvent.click(screen.getByRole('button', { name: 'Add discount' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(screen.getByText('Enter a name')).toBeInTheDocument());
    expect(onSave).not.toHaveBeenCalled();
  });

  it('shows the message of a failed save', () => {
    render(
      <DiscountListEditor
        initial={initial}
        onSave={vi.fn()}
        error="Could not save"
        labels={labels}
      />,
    );
    expect(screen.getByText('Could not save')).toBeInTheDocument();
  });
});
