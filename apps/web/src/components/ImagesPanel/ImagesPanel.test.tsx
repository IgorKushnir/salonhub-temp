import { MAX_IMAGE_BYTES, type PublicImage } from '@salonhub/shared';
import { ApiError } from '@salonhub/shared/api';
import type { ImageOwner } from '@salonhub/shared/queries';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { business } from '@/test/business';
import { image } from '@/test/market';
import { renderApp } from '@/test/render';
import { findToast } from '@/test/toasts';
import { ImagesPanel } from './ImagesPanel';

afterEach(() => vi.unstubAllEnvs());

const { id } = business;
const procedure: ImageOwner = { business_id: id, owner_type: 'PROCEDURE', owner_id: id };
const png = (size = 1) => {
  const file = new File(['x'], 'a.png', { type: 'image/png' });
  Object.defineProperty(file, 'size', { value: size });
  return file;
};
const choose = (file: File) =>
  fireEvent.change(document.querySelector('input[type="file"]')!, { target: { files: [file] } });
const open = async (
  images: PublicImage[],
  kind: PublicImage['kind'] = 'GALLERY',
  owner: ImageOwner = procedure,
) => {
  vi.stubEnv('NEXT_PUBLIC_MEDIA_URL', 'https://img.example');
  const app = renderApp(<ImagesPanel owner={owner} kind={kind} name="Anna" />, ({ get }) =>
    get.mockResolvedValue(images),
  );
  await screen.findByText(/up to 10 MB/);
  return app;
};

describe('ImagesPanel', () => {
  it('uploads a photo and shows it', async () => {
    const { api } = await open([image(1)]);
    expect(screen.getByText(/^1 of 3/)).toBeVisible();
    api.post.mockResolvedValue(image(2));
    choose(png());
    expect(await findToast('success')).toHaveTextContent('The image is uploaded');
    expect(await screen.findByRole('img', { name: 'Photos, image 2' })).toHaveAttribute(
      'src',
      'https://img.example/2.webp',
    );
  });

  it('shows only its kind and offers to replace a single image', async () => {
    const owner: ImageOwner = { business_id: id, owner_type: 'BUSINESS', owner_id: id };
    await open([image(1, 'LOGO'), image(2)], 'LOGO', owner);
    expect(screen.getAllByRole('img')).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Replace' })).toBeEnabled();
  });

  it('offers no fourth image of a procedure', async () => {
    await open([image(1), image(2), image(3)]);
    expect(screen.queryByRole('button', { name: 'Upload' })).not.toBeInTheDocument();
  });

  it.each([
    [new File(['x'], 'a.pdf', { type: 'application/pdf' }), 'Choose a JPEG, PNG or WebP image'],
    [png(MAX_IMAGE_BYTES + 1), 'larger than 10 MB'],
  ])('does not send a file that would be refused', async (file, text) => {
    const { api } = await open([]);
    choose(file);
    expect(await screen.findByRole('alert')).toHaveTextContent(text);
    expect(api.post).not.toHaveBeenCalled();
  });

  it('tells why the API refused', async () => {
    const { api } = await open([]);
    api.post.mockRejectedValue(
      new ApiError('x', { status: 503, code: 'IMAGE_STORAGE_UNAVAILABLE' }),
    );
    choose(png());
    expect(await findToast('error')).toHaveTextContent('Images cannot be uploaded now');
  });

  it('deletes only after a confirmation', async () => {
    const { api } = await open([image(1)]);
    api.delete.mockResolvedValue('');
    await userEvent.click(screen.getByRole('button', { name: 'Photos: Delete image 1' }));
    expect(api.delete).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(screen.queryByRole('img')).not.toBeInTheDocument());
    expect(api.delete).toHaveBeenCalledWith(`/businesses/${id}/media/${image(1).id}`);
  });
});
