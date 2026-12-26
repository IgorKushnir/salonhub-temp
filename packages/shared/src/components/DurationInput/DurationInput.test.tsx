import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { DurationInput } from './DurationInput';

const onChange = vi.fn();
function Example({ initial = null, error }: { initial?: number | null; error?: string }) {
  const [value, setValue] = useState(initial);
  return (
    <DurationInput
      label="Duration"
      hoursLabel="h"
      minutesLabel="min"
      value={value}
      onChange={(next) => {
        onChange(next);
        setValue(next);
      }}
      hint="Without the pause"
      error={error}
    />
  );
}
const hours = () => screen.getByLabelText<HTMLSelectElement>('Duration: h');
const minutes = () => screen.getByLabelText<HTMLSelectElement>('Duration: min');
const offered = (select: HTMLSelectElement) => [...select.options].map(({ value }) => value);

describe('DurationInput', () => {
  it('combines hours and minutes', async () => {
    render(<Example />);
    expect(screen.getByRole('group', { name: 'Duration' })).toBeVisible();
    expect(hours()).toHaveValue('0');
    await userEvent.selectOptions(hours(), '1');
    expect(onChange).toHaveBeenLastCalledWith(60);
    await userEvent.selectOptions(minutes(), '35');
    expect(onChange).toHaveBeenLastCalledWith(95);
    await userEvent.selectOptions(hours(), '0');
    expect(onChange).toHaveBeenLastCalledWith(35);
  });

  it('keeps an unusual value', () => {
    render(<Example initial={47} />);
    expect(minutes()).toHaveValue('47');
    expect(offered(minutes()).slice(8, 12)).toEqual(['40', '45', '47', '50']);
  });

  it('shows a whole day', () => {
    render(<Example initial={1440} />);
    expect(hours()).toHaveValue('24');
    expect(minutes()).toHaveValue('0');
  });

  it('describes itself with the hint or the error', () => {
    const { unmount } = render(<Example />);
    expect(hours()).toHaveAccessibleDescription('Without the pause');
    unmount();
    render(<Example error="Choose a duration" />);
    expect(screen.getByRole('alert')).toHaveTextContent('Choose a duration');
    expect(minutes()).toBeInvalid();
    expect(minutes()).toHaveAccessibleDescription('Choose a duration');
  });
});
