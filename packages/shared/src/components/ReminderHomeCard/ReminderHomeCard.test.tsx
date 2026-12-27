import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ReminderHomeCard } from './ReminderHomeCard';

describe('ReminderHomeCard', () => {
  it('shows the on text when reminders are on', () => {
    render(
      <ReminderHomeCard
        title="Reminders"
        href="/reminders"
        enabled
        onText="4 hours before"
        offText="Off"
      />,
    );
    expect(screen.getByRole('link', { name: /Reminders/ })).toHaveTextContent('4 hours before');
  });

  it('shows the off text when reminders are switched off', () => {
    render(
      <ReminderHomeCard
        title="Reminders"
        href="/reminders"
        enabled={false}
        onText="On"
        offText="Off"
      />,
    );
    expect(screen.getByText('Off')).toBeInTheDocument();
    expect(screen.queryByText('On')).toBeNull();
  });
});
