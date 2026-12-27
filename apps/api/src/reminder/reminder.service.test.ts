import { describe, expect, it } from 'vitest';
import { DisabledSmsSender, LogSmsSender } from '../sms/sms-sender';
import { availableChannels } from './reminder.service';

describe('availableChannels', () => {
  it('offers SMS only when an SMS sender is configured', () => {
    expect(availableChannels(new DisabledSmsSender())).toEqual([]);
    expect(availableChannels(new LogSmsSender())).toEqual(['SMS']);
  });

  it('never offers email, because no email sender exists yet', () => {
    expect(availableChannels(new LogSmsSender())).not.toContain('EMAIL');
  });
});
