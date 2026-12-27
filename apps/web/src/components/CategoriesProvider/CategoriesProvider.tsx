'use client';

import type { CatalogTree } from '@salonhub/shared';
import { createContext, type ReactNode, useContext } from 'react';

export type CategoryLink = Pick<CatalogTree[number], 'slug' | 'name'>;

const Categories = createContext<CategoryLink[]>([]);

/** The categories that the layout has loaded, for pages that get no data of their own. */
export function CategoriesProvider({
  categories,
  children,
}: {
  categories: CategoryLink[];
  children: ReactNode;
}) {
  return <Categories value={categories}>{children}</Categories>;
}

export const useCategories = () => useContext(Categories);
