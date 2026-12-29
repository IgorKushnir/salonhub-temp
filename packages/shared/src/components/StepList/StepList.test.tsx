import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { StepList } from './StepList';

describe('StepList', () => {
  it('numbers the steps in order', () => {
    render(
      <StepList
        steps={[
          { key: 'a', title: 'Register', text: 'Make an account' },
          { key: 'b', title: 'Publish', text: 'Send it' },
        ]}
      />,
    );
    const steps = screen.getAllByRole('listitem');
    expect(steps).toHaveLength(2);
    expect(steps[0]).toHaveTextContent('1Register');
    expect(steps[1]).toHaveTextContent('2Publish');
  });
});
