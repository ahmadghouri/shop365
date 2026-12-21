import { useQuery } from '@tanstack/react-query';
import { fetchProductReviews, type ProductReviews } from './review.service';

export function useProductReviews(productId: string) {
    return useQuery<ProductReviews>({
        queryKey: ['productReviews', productId],
        queryFn: () => fetchProductReviews(productId),
        enabled: Boolean(productId),
        refetchOnMount: 'always',
    });
}
