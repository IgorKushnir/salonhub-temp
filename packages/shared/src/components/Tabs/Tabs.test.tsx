import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { Tabs } from './Tabs';

function Example({ invalid = false }: { invalid?: boolean }) {
  const [value, setValue] = useState('data');
  return (
    <Tabs
      aria-label="Employee"
      value={value}
      onChange={setValue}
      invalidLabel="has errors"
      tabs={[
        { key: 'data', label: 'Data', content: <input aria-label="Name" /> },
        { key: 'procedures', label: 'Procedures', invalid, content: 'All procedures' },
        { key: 'hours', label: 'Hours', content: 'Week' },
      ]}
    />
  );
}
const tab = (name: string) => screen.getByRole('tab', { name });

describe('Tabs', () => {
  it('ties the tabs to their panels', async () => {
    render(<Example />);
    expect(screen.getByRole('tablist', { name: 'Employee' })).toBeVisible();
    expect(tab('Data')).toHaveAttribute('aria-selected', 'true');
    const panel = screen.getByRole('tabpanel', { name: 'Data' });
    expect(tab('Data')).toHaveAttribute('aria-controls', panel.id);
    expect(screen.getByText('Week')).not.toBeVisible();
    await userEvent.click(tab('Hours'));
    expect(screen.getByRole('tabpanel', { name: 'Hours' })).toHaveTextContent('Week');
    expect(tab('Data')).toHaveAttribute('aria-selected', 'false');
  });

  it('keeps what was typed', async () => {
    render(<Example />);
    await userEvent.type(screen.getByLabelText('Name'), 'Olha');
    await userEvent.click(tab('Hours'));
    await userEvent.click(tab('Data'));
    expect(screen.getByLabelText('Name')).toHaveValue('Olha');
  });

  it('moves with the arrow keys, Home and End', async () => {
    render(<Example />);
    await userEvent.tab();
    expect(tab('Data')).toHaveFocus();
    for (const [key, name] of [
      ['{ArrowRight}', 'Procedures'],
      ['{End}', 'Hours'],
      ['{ArrowRight}', 'Data'],
      ['{ArrowLeft}', 'Hours'],
      ['{Home}', 'Data'],
    ] as const) {
      await userEvent.keyboard(key);
      expect(tab(name)).toHaveFocus();
      expect(tab(name)).toHaveAttribute('aria-selected', 'true');
    }
    // Only the selected tab is a tab stop; the next one is the content.
    await userEvent.tab();
    expect(screen.getByLabelText('Name')).toHaveFocus();
  });

  it('marks a tab with errors', () => {
    render(<Example invalid />);
    expect(tab('Procedures has errors')).toBeVisible();
    expect(tab('Hours')).toBeVisible();
  });
});
