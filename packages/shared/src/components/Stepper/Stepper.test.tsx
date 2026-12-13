import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Stepper } from './Stepper';

const steps = [
  { key: 'draft', label: 'Not published' },
  { key: 'review', label: 'In review' },
  { key: 'live', label: 'Published' },
  { key: 'polish', label: 'Polish profile' },
];

const statuses = () => screen.getAllByRole('listitem').map((li) => li.dataset.status);

describe('Stepper', () => {
  it('renders an ordered list of steps', () => {
    render(<Stepper steps={steps} current="draft" aria-label="Progress" />);
    expect(screen.getByRole('list', { name: 'Progress' }).tagName).toBe('OL');
    expect(screen.getAllByRole('listitem')).toHaveLength(4);
    expect(screen.getByText('In review')).toBeInTheDocument();
  });

  it('marks earlier steps complete, the active one current and later ones upcoming', () => {
    render(<Stepper steps={steps} current="live" />);
    expect(statuses()).toEqual(['complete', 'complete', 'current', 'upcoming']);
  });

  it('flags only the current step with aria-current', () => {
    render(<Stepper steps={steps} current="review" />);
    const items = screen.getAllByRole('listitem');
    expect(items[1]).toHaveAttribute('aria-current', 'step');
    expect(items[0]).not.toHaveAttribute('aria-current');
    expect(items[2]).not.toHaveAttribute('aria-current');
  });

  it('dims upcoming steps with the muted token', () => {
    render(<Stepper steps={steps} current="draft" />);
    const items = screen.getAllByRole('listitem');
    expect(items[0]).toHaveClass('text-text-primary');
    expect(items[1]).toHaveClass('text-text-muted');
  });

  it('draws a connector after every step except the last', () => {
    render(<Stepper steps={steps} current="draft" />);
    const items = screen.getAllByRole('listitem');
    expect(items[0]!.className).toContain('after:bg-border');
    expect(items[3]!.className).not.toContain('after:bg-border');
  });

  it('adds screen-reader text to completed steps', () => {
    render(<Stepper steps={steps} current="live" completeLabel="Completed" />);
    expect(screen.getAllByText('Completed')).toHaveLength(2);
  });

  it('treats an unknown current key as all upcoming', () => {
    render(<Stepper steps={steps} current="nope" />);
    expect(statuses()).toEqual(['upcoming', 'upcoming', 'upcoming', 'upcoming']);
  });
});
