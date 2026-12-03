import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import {
    getBusinesses,
    getCategories,
    getCategoryProducts,
    getHeaderImages,
    getRandomProducts,
} from './home.service';

export const homeQueryKeys = {
    businesses: ['home', 'businesses'] as const,
    categories: ['home', 'categories'] as const,
    categoryProducts: (categoryId: string, type: string, search: string) =>
        ['home', 'category-products', categoryId, type, search] as const,
    headerImages: ['home', 'header-images'] as const,
    randomProducts: ['home', 'random-products'] as const,
};

export function useBusinesses() {
    return useQuery({
        queryKey: homeQueryKeys.businesses,
        queryFn: getBusinesses,
    });
}

export function useCategories() {
    return useQuery({
        queryKey: homeQueryKeys.categories,
        queryFn: getCategories,
        staleTime: 0,
        refetchOnMount: 'always',
        refetchOnReconnect: true,
    });
}

export function useCategoryProducts(
    categoryId: string,
    type = 'All',
    search = '',
) {
    return useQuery({
        queryKey: homeQueryKeys.categoryProducts(categoryId, type, search),
        // First 50 matches — used by the search-driven product pickers.
        queryFn: () => getCategoryProducts(categoryId, { type, search, page: 1, perPage: 50 }),
        enabled: Boolean(categoryId),
    });
}

/** Category products 20 at a time (call fetchNextPage near the end of the list). */
export function useCategoryProductsPaged(categoryId: string, type = 'All', search = '') {
    return useInfiniteQuery({
        queryKey: [...homeQueryKeys.categoryProducts(categoryId, type, search), 'paged'],
        queryFn: ({ pageParam }) => getCategoryProducts(categoryId, { type, search, page: pageParam, perPage: 20 }),
        initialPageParam: 1,
        getNextPageParam: (last) => (last?.pagination?.has_more ? last.pagination.page + 1 : undefined),
        enabled: Boolean(categoryId),
    });
}

export function useHeaderImages() {
    return useQuery({
        queryKey: homeQueryKeys.headerImages,
        queryFn: getHeaderImages,
    });
}

export function useRandomProducts() {
    return useQuery({
        queryKey: homeQueryKeys.randomProducts,
        queryFn: getRandomProducts,
    });
}
