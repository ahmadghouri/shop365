import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import {
    fetchProviderCatalog,
    fetchProviderDetail,
    fetchProviderReviews,
    fetchProvidersByCategory,
    type ProviderDetail,
    type ProviderReview,
    type ProviderListItem,
} from './providerDetail.service';

export function useProviderDetail(businessId: string) {
    return useQuery<ProviderDetail>({
        queryKey: ['providerDetail', businessId],
        queryFn: () => fetchProviderDetail(businessId),
        enabled: !!businessId,
    });
}

/** Shop products, 20 at a time (call fetchNextPage near the end of the list). */
export function useProviderCatalog(businessId: string, type = 'All') {
    return useInfiniteQuery({
        queryKey: ['providerCatalog', businessId, type],
        queryFn: ({ pageParam }) => fetchProviderCatalog(businessId, { page: pageParam, type }),
        initialPageParam: 1,
        getNextPageParam: (last) => (last?.pagination?.has_more ? last.pagination.page + 1 : undefined),
        enabled: !!businessId,
    });
}

export function useProviderReviews(businessId: string) {
    return useQuery<ProviderReview[]>({
        queryKey: ['providerReviews', businessId],
        queryFn: () => fetchProviderReviews(businessId),
        enabled: !!businessId,
    });
}

export function useProvidersByCategory(categoryId: string) {
    return useQuery<ProviderListItem[]>({
        queryKey: ['providersByCategory', categoryId],
        queryFn: () => fetchProvidersByCategory(categoryId),
        enabled: !!categoryId,
    });
}
