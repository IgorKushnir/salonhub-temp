import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Notice } from './Notice';

describe('Notice', () => {
  it.each([
    ['info', 'note'],
    ['success', 'status'],
    ['error', 'alert'],
  ] as const)('announces %s as %s', (tone, role) => {
    render(<Notice tone={tone}>Text</Notice>);
    expect(screen.getByRole(role)).toHaveTextContent('Text');
  });

  it('renders nothing without a message', () => {
    const { container } = render(<Notice tone="error">{undefined}</Notice>);
    expect(container).toBeEmptyDOMElement();
  });
});
