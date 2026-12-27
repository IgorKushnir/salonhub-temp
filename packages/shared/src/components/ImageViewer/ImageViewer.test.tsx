import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { ImageViewer } from './ImageViewer';

const images = ['a', 'b', 'c'].map((id) => ({ id, src: `/${id}.webp` }));

function Example({ count = 3 }: { count?: number }) {
  const [index, setIndex] = useState<number | null>(null);
  return (
    <>
      <button onClick={() => setIndex(Math.min(1, count - 1))}>Open</button>
      <ImageViewer
        images={images.slice(0, count)}
        index={index}
        onChange={setIndex}
        title="Manicure"
        closeLabel="Close"
        previousLabel="Previous"
        nextLabel="Next"
        positionLabel={(position, total) => `${position} of ${total}`}
      />
    </>
  );
}
const shown = () => screen.getByRole('img').getAttribute('src');
const open = async (count?: number) => {
  render(<Example count={count} />);
  await userEvent.click(screen.getByRole('button', { name: 'Open' }));
};

describe('ImageViewer', () => {
  it('shows the chosen image and moves through the set with buttons', async () => {
    await open();
    expect(screen.getByRole('dialog', { name: 'Manicure' })).toBeVisible();
    expect(screen.getByRole('img', { name: 'Manicure: 2 of 3' })).toHaveAttribute('src', '/b.webp');
    const next = screen.getByRole('button', { name: 'Next' });
    await userEvent.click(next);
    expect(shown()).toBe('/c.webp');
    await userEvent.click(next);
    expect(shown()).toBe('/a.webp');
    await userEvent.click(screen.getByRole('button', { name: 'Previous' }));
    expect(shown()).toBe('/c.webp');
  });

  it('works with the keyboard and returns the focus', async () => {
    await open();
    await userEvent.keyboard('{ArrowLeft}');
    expect(shown()).toBe('/a.webp');
    await userEvent.keyboard('{ArrowRight}{ArrowRight}');
    expect(shown()).toBe('/c.webp');
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Open' })).toHaveFocus();
  });

  it('has nowhere to move from a single image', async () => {
    await open(1);
    expect(screen.queryByRole('button', { name: 'Next' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Previous' })).not.toBeInTheDocument();
    await userEvent.keyboard('{ArrowRight}');
    expect(shown()).toBe('/a.webp');
  });
});
