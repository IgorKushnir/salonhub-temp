import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ChannelCheckboxes, type ChannelCheckboxesLabels } from './ChannelCheckboxes';

const labels: ChannelCheckboxesLabels = {
  all: 'All channels',
  EMAIL: 'Email',
  SMS: 'SMS',
  unavailable: 'Not available yet',
};

describe('ChannelCheckboxes', () => {
  it('ticks SMS and reports the new list', async () => {
    const onChange = vi.fn();
    render(
      <ChannelCheckboxes value={[]} available={['SMS']} onChange={onChange} labels={labels} />,
    );
    await userEvent.click(screen.getByRole('checkbox', { name: 'SMS' }));
    expect(onChange).toHaveBeenCalledWith(['SMS']);
  });

  it('ticks every usable channel with "All channels"', async () => {
    const onChange = vi.fn();
    render(
      <ChannelCheckboxes
        value={[]}
        available={['SMS', 'EMAIL']}
        onChange={onChange}
        labels={labels}
      />,
    );
    await userEvent.click(screen.getByRole('checkbox', { name: 'All channels' }));
    expect(onChange).toHaveBeenCalledWith(['EMAIL', 'SMS']);
  });

  it('disables a channel without a provider and says why', () => {
    render(
      <ChannelCheckboxes value={['SMS']} available={['SMS']} onChange={() => {}} labels={labels} />,
    );
    expect(screen.getByRole('checkbox', { name: 'Email' })).toBeDisabled();
    expect(screen.getByText('Not available yet')).toBeInTheDocument();
  });

  it('keeps "All channels" ticked only when every usable channel is on', () => {
    render(
      <ChannelCheckboxes value={['SMS']} available={['SMS']} onChange={() => {}} labels={labels} />,
    );
    expect(screen.getByRole('checkbox', { name: 'All channels' })).toBeChecked();
  });
});
