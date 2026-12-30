import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { ApiClient } from '../api';
import type { MediaKind } from '../schemas/media';
import { ApiProvider } from './api-provider';
import {
  type ImageOwner,
  useDeleteImageMutation,
  useImagesQuery,
  useUploadImageMutation,
} from './media';

const image = (id: string, kind: MediaKind) => ({ id, kind, storage_key: id, variants: [] });
const file = new File(['x'], 'a.png', { type: 'image/png' });
const business: ImageOwner = { business_id: 'b', owner_type: 'BUSINESS', owner_id: 'b' };

async function setup(owner: ImageOwner, kind: MediaKind, answer: object, loaded: object[]) {
  const api = {
    get: vi.fn().mockResolvedValue(loaded),
    post: vi.fn().mockResolvedValue(answer),
    delete: vi.fn().mockResolvedValue(''),
  };
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      <ApiProvider client={api as unknown as ApiClient}>{children}</ApiProvider>
    </QueryClientProvider>
  );
  const { result } = renderHook(
    () => ({
      images: useImagesQuery(owner),
      upload: useUploadImageMutation(owner, kind),
      remove: useDeleteImageMutation(owner),
    }),
    { wrapper },
  );
  await waitFor(() => expect(result.current.images.data).toEqual(loaded));
  const ids = () => result.current.images.data!.map(({ id }) => id);
  return { api, result, ids };
}

describe('image queries', () => {
  it('uploads a photo of a business after the others', async () => {
    const loaded = [image('1', 'LOGO'), image('2', 'GALLERY')];
    const { api, result, ids } = await setup(business, 'GALLERY', image('3', 'GALLERY'), loaded);
    const fields = { owner_type: 'BUSINESS', owner_id: 'b' };
    expect(api.get).toHaveBeenCalledWith('/businesses/b/media', { params: fields });
    await act(() => result.current.upload.mutateAsync(file));
    const [url, form] = api.post.mock.calls[0] as [string, FormData];
    expect(url).toBe('/businesses/b/media');
    expect(Object.fromEntries(form)).toEqual({ ...fields, kind: 'GALLERY', file });
    await waitFor(() => expect(ids()).toEqual(['1', '2', '3']));
  });

  it('replaces the logo and nothing else', async () => {
    const loaded = [image('1', 'LOGO'), image('2', 'GALLERY')];
    const { result, ids } = await setup(business, 'LOGO', image('3', 'LOGO'), loaded);
    await act(() => result.current.upload.mutateAsync(file));
    await waitFor(() => expect(ids()).toEqual(['2', '3']));
  });

  it('sends only the file for the own avatar, and removes it', async () => {
    const { api, result, ids } = await setup(
      { owner_type: 'USER' },
      'AVATAR',
      image('1', 'AVATAR'),
      [],
    );
    await act(() => result.current.upload.mutateAsync(file));
    const [url, form] = api.post.mock.calls[0] as [string, FormData];
    expect([url, [...form.keys()]]).toEqual(['/users/me/media', ['file']]);
    await waitFor(() => expect(ids()).toEqual(['1']));
    await act(() => result.current.remove.mutateAsync('1'));
    expect(api.delete).toHaveBeenCalledWith('/users/me/media/1');
    await waitFor(() => expect(ids()).toEqual([]));
  });
});
