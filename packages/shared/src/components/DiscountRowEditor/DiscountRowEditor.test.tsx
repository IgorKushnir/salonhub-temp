import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { DiscountRowEditor, type DiscountRowLabels } from './DiscountRowEditor';

const labels: DiscountRowLabels = {
  name: 'Name',
  size: 'Size',
  type: 'Type',
  percent: '%',
  fixed: '₴',
  remove: 'Remove',
};

function setup(value: { name: string; type: 'PERCENT' | 'FIXED_AMOUNT'; size: number }) {
  const onChange = vi.fn();
  const onRemove = vi.fn();
  render(
    <DiscountRowEditor
      id="row"
      value={value}
      onChange={onChange}
      onRemove={onRemove}
      labels={labels}
    />,
  );
  return { onChange, onRemove };
}

describe('DiscountRowEditor', () => {
  it('shows a percent as it is', () => {
    setup({ name: 'New clients', type: 'PERCENT', size: 20 });
    expect(screen.getByLabelText('Name')).toHaveValue('New clients');
    expect(screen.getByLabelText('Size')).toHaveValue(20);
  });

  it('shows a fixed amount in whole hryvnia', () => {
    setup({ name: 'Loyal', type: 'FIXED_AMOUNT', size: 20000 });
    expect(screen.getByLabelText('Size')).toHaveValue(200);
  });

  it('reports a new name', () => {
    const { onChange } = setup({ name: '', type: 'PERCENT', size: 0 });
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Loyal' } });
    expect(onChange).toHaveBeenCalledWith({ name: 'Loyal', type: 'PERCENT', size: 0 });
  });

  it('stores a fixed amount in minor units', () => {
    const { onChange } = setup({ name: 'Loyal', type: 'FIXED_AMOUNT', size: 0 });
    fireEvent.change(screen.getByLabelText('Size'), { target: { value: '200' } });
    expect(onChange).toHaveBeenCalledWith({ name: 'Loyal', type: 'FIXED_AMOUNT', size: 20000 });
  });

  it('stores an empty or negative size as zero', () => {
    const { onChange } = setup({ name: 'X', type: 'PERCENT', size: 10 });
    fireEvent.change(screen.getByLabelText('Size'), { target: { value: '' } });
    expect(onChange).toHaveBeenLastCalledWith({ name: 'X', type: 'PERCENT', size: 0 });
    fireEvent.change(screen.getByLabelText('Size'), { target: { value: '-5' } });
    expect(onChange).toHaveBeenLastCalledWith({ name: 'X', type: 'PERCENT', size: 0 });
  });

  it('calls remove when the row is removed', () => {
    const { onRemove } = setup({ name: 'X', type: 'PERCENT', size: 10 });
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
    expect(onRemove).toHaveBeenCalledTimes(1);
  });

  it('shows the errors of the row', () => {
    render(
      <DiscountRowEditor
        id="row"
        value={{ name: '', type: 'PERCENT', size: 0 }}
        onChange={vi.fn()}
        onRemove={vi.fn()}
        labels={labels}
        nameError="Enter a name"
        sizeError="Enter a size"
      />,
    );
    expect(screen.getByText('Enter a name')).toBeInTheDocument();
    expect(screen.getByText('Enter a size')).toBeInTheDocument();
  });
});
