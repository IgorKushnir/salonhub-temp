import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { TeamCopyCheckboxes, type TeamCopyCheckboxesLabels } from './TeamCopyCheckboxes';

const labels: TeamCopyCheckboxesLabels = {
  sendAll: 'Send to all',
  OWNER: 'Owner',
  MANAGER: 'Managers',
  EMPLOYEE: 'Employees',
};

describe('TeamCopyCheckboxes', () => {
  it('ticks every role with "Send to all"', async () => {
    const onChange = vi.fn();
    render(<TeamCopyCheckboxes value={[]} onChange={onChange} labels={labels} />);
    await userEvent.click(screen.getByRole('checkbox', { name: 'Send to all' }));
    expect(onChange).toHaveBeenCalledWith(['OWNER', 'MANAGER', 'EMPLOYEE']);
  });

  it('keeps the roles in the fixed order when one is ticked', async () => {
    const onChange = vi.fn();
    render(<TeamCopyCheckboxes value={['EMPLOYEE']} onChange={onChange} labels={labels} />);
    await userEvent.click(screen.getByRole('checkbox', { name: 'Owner' }));
    expect(onChange).toHaveBeenCalledWith(['OWNER', 'EMPLOYEE']);
  });

  it('clears one role', async () => {
    const onChange = vi.fn();
    render(<TeamCopyCheckboxes value={['OWNER', 'MANAGER']} onChange={onChange} labels={labels} />);
    await userEvent.click(screen.getByRole('checkbox', { name: 'Managers' }));
    expect(onChange).toHaveBeenCalledWith(['OWNER']);
  });

  it('is not checked "Send to all" when only some roles are ticked', () => {
    render(<TeamCopyCheckboxes value={['OWNER']} onChange={() => {}} labels={labels} />);
    expect(screen.getByRole('checkbox', { name: 'Send to all' })).not.toBeChecked();
  });
});
