import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CoverImage } from './CoverImage';

describe('CoverImage', () => {
  afterEach(() => vi.restoreAllMocks());

  it('shows the image in the given shape', () => {
    render(<CoverImage src="/a.webp" name="Anna" alt="Hall" className="size-20" />);
    const image = screen.getByRole('img', { name: 'Hall' });
    expect(image).toHaveAttribute('src', '/a.webp');
    expect(image).toHaveAttribute('loading', 'lazy');
    expect(image).toHaveClass('size-20');
  });

  it('shows the first letter in the same shape without an image', () => {
    render(<CoverImage src={null} name=" їжачок" alt="Hall" className="size-20" />);
    const placeholder = screen.getByRole('img', { name: 'Hall' });
    expect(placeholder).toHaveTextContent('Ї');
    expect(placeholder).toHaveClass('size-20');
  });

  it('is skipped by screen readers next to the name', () => {
    render(<CoverImage src={null} name="Anna" />);
    expect(screen.getByText('A')).toHaveAttribute('aria-hidden', 'true');
    cleanup();
    render(<CoverImage src="/a.webp" name="Anna" />);
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  it('replaces an image that fails, and tries another one', () => {
    const { rerender } = render(<CoverImage src="/a.webp" name="Anna" alt="Hall" />);
    fireEvent.error(screen.getByRole('img'));
    expect(screen.getByRole('img', { name: 'Hall' })).toHaveTextContent('A');
    rerender(<CoverImage src="/b.webp" name="Anna" alt="Hall" />);
    expect(screen.getByRole('img', { name: 'Hall' })).toHaveAttribute('src', '/b.webp');
  });

  it('notices an image that failed before the page became interactive', () => {
    vi.spyOn(HTMLImageElement.prototype, 'complete', 'get').mockReturnValue(true);
    vi.spyOn(HTMLImageElement.prototype, 'naturalWidth', 'get').mockReturnValue(0);
    render(<CoverImage src="/a.webp" name="Anna" alt="Hall" />);
    expect(screen.getByRole('img', { name: 'Hall' })).toHaveTextContent('A');
  });
});
