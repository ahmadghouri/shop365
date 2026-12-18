import { useEffect, useMemo, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Order, OrderDetail } from '@/api/orders/order.service';

/** Pull the vendor's business id out of an order's items (raw ObjectId or populated). */
export function orderBusinessId(order?: Order): string | null {
    const biz = order?.items?.[0]?.product_id?.business_id;
    if (!biz) return null;
    return typeof biz === 'string' ? biz : (biz._id ?? null);
}

const closedKey = (orderId: string) => `review_closed_${orderId}`;

/**
 * Encapsulates the post-delivery review flow: what still needs reviewing
 * (vendor / rider), whether to auto-open the modal, and the local submitted
 * state. Backend flags (`reviewed`, `rider_reviewed`) ensure it never
 * re-prompts once an order has been reviewed. Closing the modal is remembered
 * on the phone: after that it only opens from the "Rate your experience" button.
 */
export function useOrderReview(order: Order | undefined, detail: OrderDetail | undefined) {
    const delivered = order?.status === 'delivered';
    const businessId = orderBusinessId(order);
    const hasRider = !!order?.rider?._id;
    const orderId = order?._id;
    const detailLoaded = !!detail;

    const needVendorReview = !!businessId && !detail?.reviewed;
    const needRiderReview = hasRider && !detail?.rider_reviewed;

    const [locallyReviewed, setLocallyReviewed] = useState(false);
    const canReview = (needVendorReview || needRiderReview) && !locallyReviewed;
    const alreadyReviewed = locallyReviewed || (!needVendorReview && !needRiderReview);

    const [showReview, setShowReview] = useState(false);
    const autoPromptedRef = useRef(false);
    useEffect(() => {
        // Wait for the details: they say whether the order is already reviewed.
        if (!orderId || !detailLoaded || !delivered || !canReview || autoPromptedRef.current) return;
        autoPromptedRef.current = true;
        AsyncStorage.getItem(closedKey(orderId))
            .then((closed) => {
                if (!closed) setShowReview(true);
            })
            .catch(() => {});
    }, [orderId, detailLoaded, delivered, canReview]);

    return useMemo(
        () => ({
            delivered,
            businessId,
            needVendorReview,
            needRiderReview,
            canReview,
            alreadyReviewed,
            showReview,
            openReview: () => setShowReview(true),
            closeReview: () => {
                setShowReview(false);
                if (orderId) AsyncStorage.setItem(closedKey(orderId), '1').catch(() => {});
            },
            markReviewed: () => setLocallyReviewed(true),
        }),
        [
            orderId,
            delivered,
            businessId,
            needVendorReview,
            needRiderReview,
            canReview,
            alreadyReviewed,
            showReview,
        ]
    );
}
