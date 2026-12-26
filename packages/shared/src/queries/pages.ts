import type { Paginated } from '../types';

/** Options of an infinite query over a list that the API returns in pages. */
export const PAGES = {
  initialPageParam: 1,
  getNextPageParam: ({ page, page_size, total }: Paginated<unknown>) =>
    page * page_size < total ? page + 1 : undefined,
};
