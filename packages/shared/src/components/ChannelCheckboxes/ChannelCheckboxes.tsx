'use client';

import type { ReminderPageChannel } from '../../schemas/reminder';
import { Checkbox } from '../Checkbox';

export interface ChannelCheckboxesLabels {
  all: string;
  EMAIL: string;
  SMS: string;
  /** Shown next to a channel that has no provider. */
  unavailable: string;
}

export interface ChannelCheckboxesProps {
  value: ReminderPageChannel[];
  /** The channels the platform can send. Others are shown but cannot be ticked. */
  available: ReminderPageChannel[];
  onChange: (value: ReminderPageChannel[]) => void;
  labels: ChannelCheckboxesLabels;
  channels?: ReminderPageChannel[];
}

const ORDER: ReminderPageChannel[] = ['EMAIL', 'SMS'];

/** "All channels" and one box per channel. The box of a channel without a provider is disabled. */
export function ChannelCheckboxes({
  value,
  available,
  onChange,
  labels,
  channels = ORDER,
}: ChannelCheckboxesProps) {
  const usable = channels.filter((channel) => available.includes(channel));
  const all = usable.length > 0 && usable.every((channel) => value.includes(channel));
  const some = usable.some((channel) => value.includes(channel));

  const toggleAll = (checked: boolean) => {
    // Keeps the channels that cannot be used as they are, and ticks or clears the usable ones.
    const others = value.filter((channel) => !usable.includes(channel));
    onChange(checked ? [...others, ...usable] : others);
  };
  const toggle = (channel: ReminderPageChannel, checked: boolean) =>
    onChange(
      checked
        ? [...value.filter((item) => item !== channel), channel]
        : value.filter((item) => item !== channel),
    );

  return (
    <div className="flex flex-col gap-3">
      <Checkbox
        checked={all}
        indeterminate={!all && some}
        disabled={usable.length === 0}
        onChange={toggleAll}
      >
        {labels.all}
      </Checkbox>
      {channels.map((channel) => {
        const offered = available.includes(channel);
        return (
          <div key={channel} className="flex flex-col gap-1 pl-6">
            <Checkbox
              checked={value.includes(channel)}
              disabled={!offered}
              onChange={(checked) => toggle(channel, checked)}
            >
              {labels[channel]}
            </Checkbox>
            {offered ? null : (
              <span className="text-sm text-text-secondary">{labels.unavailable}</span>
            )}
          </div>
        );
      })}
    </div>
  );
}
