import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Typography, type TypographyVariant } from './Typography';

describe('Typography', () => {
  it.each<[TypographyVariant, string, string[]]>([
    ['title-xl', 'H1', ['text-title-xl', 'font-semibold']],
    ['title-l', 'H2', ['text-title-l', 'font-semibold']],
    ['title-m', 'H3', ['text-title-m', 'font-semibold']],
    ['title-s', 'H4', ['text-title-s', 'font-medium', 'uppercase']],
    ['paragraph-l', 'P', ['text-paragraph-l', 'font-normal']],
    ['paragraph-m', 'P', ['text-paragraph-m', 'font-normal']],
  ])('renders %s as <%s> with its scale classes', (variant, tag, classes) => {
    render(<Typography variant={variant}>Text</Typography>);
    const el = screen.getByText('Text');
    expect(el.tagName).toBe(tag);
    expect(el).toHaveClass(...classes);
  });

  it('defaults to paragraph-l', () => {
    render(<Typography>Body</Typography>);
    expect(screen.getByText('Body')).toHaveClass('text-paragraph-l');
  });

  it('resets margins so spacing is up to the layout', () => {
    render(<Typography variant="title-m">Title</Typography>);
    expect(screen.getByText('Title')).toHaveClass('m-0');
  });

  it('uses token colours: primary by default, muted for title-s', () => {
    render(
      <>
        <Typography variant="title-l">Big</Typography>
        <Typography variant="title-s">Section</Typography>
      </>,
    );
    expect(screen.getByText('Big')).toHaveClass('text-text-primary');
    expect(screen.getByText('Section')).toHaveClass('text-text-muted');
  });

  it('lets colour be overridden', () => {
    render(
      <Typography variant="paragraph-m" color="secondary">
        Hint
      </Typography>,
    );
    const el = screen.getByText('Hint');
    expect(el).toHaveClass('text-text-secondary');
    expect(el).not.toHaveClass('text-text-primary');
  });

  it('lets the element be overridden with as', () => {
    render(
      <Typography variant="title-l" as="h3">
        Heading
      </Typography>,
    );
    expect(screen.getByRole('heading', { level: 3, name: 'Heading' })).toBeInTheDocument();
  });

  it('merges className and passes through attributes', () => {
    render(
      <Typography variant="paragraph-m" className="mt-4" id="x">
        Note
      </Typography>,
    );
    const el = screen.getByText('Note');
    expect(el).toHaveClass('mt-4');
    expect(el).toHaveAttribute('id', 'x');
  });
});
