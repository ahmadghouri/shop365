import { useQuery } from '@tanstack/react-query';
import { fetchClosedShops, type ClosedShop } from '@/components/checkout/ShopClosedModal';

/** Business id of an API product (business_id can be an id or a populated shop). */
export function productBusinessId(product: any): string {
    const b = product?.business_id;
    return String(b?._id || b?.id || b || '');
}

/**
 * Which of these shops can't take an order right now, as { [shopId]: info }.
 * Checked again every minute so cards change when a shop opens or closes.
 */
export function useClosedShops(businessIds: (string | undefined)[]) {
    const ids = [...new Set(businessIds.filter(Boolean) as string[])].sort();
    const { data } = useQuery({
        queryKey: ['closed-shops', ids.join(',')],
        queryFn: () => fetchClosedShops(ids),
        enabled: ids.length > 0,
        staleTime: 30_000,
        refetchInterval: 60_000,
    });
    const map: Record<string, ClosedShop> = {};
    for (const shop of data || []) map[String(shop.id)] = shop;
    return map;
}
