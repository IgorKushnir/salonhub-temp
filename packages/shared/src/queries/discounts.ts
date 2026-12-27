import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Discount, SaveDiscountsInput } from '../schemas/discount';
import { useApi } from './api-provider';
import { queryKeys } from './keys';

/** The ready discounts of a business, in the order of the list. */
export function useDiscountsQuery(business_id: string) {
  const api = useApi();
  return useQuery({
    queryKey: queryKeys.discounts(business_id),
    queryFn: () => api.get<Discount[]>(`/businesses/${business_id}/discounts`),
  });
}

/** Replaces the whole list; the answer is the list as saved. */
export function useSaveDiscountsMutation(business_id: string) {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: SaveDiscountsInput) =>
      api.put<Discount[]>(`/businesses/${business_id}/discounts`, input),
    onSuccess: (discounts) => {
      queryClient.setQueryData(queryKeys.discounts(business_id), discounts);
    },
  });
}
