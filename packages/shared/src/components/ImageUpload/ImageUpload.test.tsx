import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ImageUpload, type ImageUploadProps } from './ImageUpload';

const image = (id: string) => ({
  id,
  src: `/${id}.webp`,
  alt: `Image ${id}`,
  removeLabel: `Remove ${id}`,
});
const file = new File(['x'], 'a.png', { type: 'image/png' });

function setup(props: Partial<ImageUploadProps> = {}) {
  const onSelect = vi.fn();
  const onRemove = vi.fn();
  const { container } = render(
    <ImageUpload
      images={[]}
      name="Anna"
      accept={['image/png', 'image/webp']}
      uploadLabel="Upload"
      onSelect={onSelect}
      onRemove={onRemove}
      {...props}
    />,
  );
  const input = container.querySelector<HTMLInputElement>('input[type="file"]');
  return { onSelect, onRemove, input };
}

describe('ImageUpload', () => {
  it('opens the choice of files and gives the chosen one, also twice', async () => {
    const { onSelect, input } = setup();
    expect(input).toHaveAttribute('accept', 'image/png,image/webp');
    const click = vi.spyOn(input!, 'click');
    await userEvent.click(screen.getByRole('button', { name: 'Upload' }));
    expect(click).toHaveBeenCalledOnce();
    await userEvent.upload(input!, file);
    await userEvent.upload(input!, file);
    expect(onSelect.mock.calls).toEqual([[file], [file]]);
  });

  it('shows the images and removes the right one', async () => {
    const { onRemove } = setup({ images: [image('1'), image('2')], max: 3 });
    expect(screen.getByRole('img', { name: 'Image 1' })).toHaveAttribute('src', '/1.webp');
    await userEvent.click(screen.getByRole('button', { name: 'Remove 2' }));
    expect(onRemove).toHaveBeenCalledExactlyOnceWith('2');
  });

  it('offers no more than the maximum, but replaces a single image', () => {
    setup({ images: [image('1'), image('2')], max: 2 });
    expect(screen.queryByRole('button', { name: 'Upload' })).not.toBeInTheDocument();
    setup({ images: [image('3')], uploadLabel: 'Replace' });
    expect(screen.getByRole('button', { name: 'Replace' })).toBeEnabled();
  });

  it('shows the error instead of the hint', () => {
    setup({ hint: 'Up to 10 MB', error: 'Too large' });
    expect(screen.getByRole('alert')).toHaveTextContent('Too large');
    expect(screen.queryByText('Up to 10 MB')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Upload' })).toHaveAccessibleDescription('Too large');
  });

  it('can be disabled', () => {
    setup({ images: [image('1')], disabled: true });
    for (const button of screen.getAllByRole('button')) expect(button).toBeDisabled();
  });
});
