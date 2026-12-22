import { useEffect, useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppBackground } from '@/components/AppBackground';
import { CartItem } from '@/components/cart/CartItem';
import { CartHeader } from '@/components/cart/CartHeader';
import { MonthlyGroceryBanner } from '@/components/cart/MonthlyGroceryBanner';
import { CartEmptyState } from '@/components/cart/CartEmptyState';
import { CartOrderSummary } from '@/components/cart/CartOrderSummary';
import { CartCheckoutBar } from '@/components/cart/CartCheckoutBar';
import { ShopClosedModal, fetchClosedShops, type ClosedShop } from '@/components/checkout/ShopClosedModal';
import { MinimumOrderNotMetModal } from '@/components/cart/MinimumOrderNotMetModal';
import { useMonthlyGroceryCards } from '@/api/monthly-grocery/useMonthlyGroceryQueries';
import { useCartStore } from '@/lib/cartStore';

type CartPageProps = {
    onBack?: () => void;
    onCheckout?: (excludedVendorIds?: string[]) => void;
    onMonthlyGrocery?: () => void;
};

export function CartPage({ onBack, onCheckout, onMonthlyGrocery }: CartPageProps) {
    const { items, updateQuantity, removeItem, getVendorSummaries, getTotal, loadCart } =
        useCartStore();
    const [refreshing, setRefreshing] = useState(false);

    const handleRefresh = async () => {
        setRefreshing(true);
        await loadCart();
        setRefreshing(false);
    };

    const { data: monthlyCards = [] } = useMonthlyGroceryCards();
    const [selectedCardId, setSelectedCardId] = useState('');
    const [showCardSelector, setShowCardSelector] = useState(false);
    const [minimumOpen, setMinimumOpen] = useState(false);
    const [checking, setChecking] = useState(false);
    const [closedShops, setClosedShops] = useState<ClosedShop[] | null>(null);
    // Shops already left out (closed ones) when the minimum-order popup opens.
    const [leftOut, setLeftOut] = useState<string[]>([]);

    useEffect(() => {
        if (!selectedCardId && monthlyCards.length > 0) setSelectedCardId(monthlyCards[0]._id);
        if (selectedCardId && !monthlyCards.some((card) => card._id === selectedCardId)) {
            setSelectedCardId(monthlyCards[0]?._id || '');
        }
    }, [monthlyCards, selectedCardId]);

    const vendorSummaries = getVendorSummaries();
    const total = getTotal();
    const blockedVendors = vendorSummaries.filter(
        (v) => v.minimumOrder > 0 && v.subtotal < v.minimumOrder && !leftOut.includes(v.businessId)
    );

    /** Go to checkout without `excluded` shops, after the minimum-order check. */
    const proceed = (excluded: string[]) => {
        const blocked = vendorSummaries.filter(
            (v) => v.minimumOrder > 0 && v.subtotal < v.minimumOrder && !excluded.includes(v.businessId)
        );
        if (blocked.length > 0) {
            setLeftOut(excluded);
            setMinimumOpen(true);
            return;
        }
        onCheckout?.(excluded.length ? excluded : undefined);
    };

    const handleCheckout = async () => {
        setChecking(true);
        const closed = await fetchClosedShops(vendorSummaries.map((v) => v.businessId));
        setChecking(false);
        if (closed.length) {
            setClosedShops(closed);
            return;
        }
        proceed([]);
    };

    const closedIds = (closedShops ?? []).map((s) => s.id);
    const someShopsOpen = vendorSummaries.some((v) => !closedIds.includes(v.businessId));

    const proceedWithoutBlocked = () => {
        setMinimumOpen(false);
        onCheckout?.([...leftOut, ...blockedVendors.map((v) => v.businessId)]);
    };

    return (
        <AppBackground>
            <SafeAreaView className="flex-1" edges={['top', 'left', 'right']}>
                <CartHeader itemCount={items.length} onBack={onBack} />

                <ScrollView
                    className="flex-1"
                    showsVerticalScrollIndicator={false}
                    refreshControl={
                        <RefreshControl
                            refreshing={refreshing}
                            onRefresh={handleRefresh}
                            tintColor="#EAB308"
                            colors={['#EAB308']}
                        />
                    }
                >
                    <MonthlyGroceryBanner
                        cards={monthlyCards}
                        selectedCardId={selectedCardId}
                        showSelector={showCardSelector}
                        onOpenSelector={() => setShowCardSelector(true)}
                        onCloseSelector={() => setShowCardSelector(false)}
                        onSelectCard={setSelectedCardId}
                        onMonthlyGrocery={onMonthlyGrocery}
                    />

                    {items.length === 0 ? (
                        <CartEmptyState />
                    ) : (
                        <View className="mt-5 gap-3 px-5">
                            {items.map((item) => (
                                <CartItem
                                    key={item.id}
                                    item={item}
                                    onRemove={removeItem}
                                    onUpdateQuantity={updateQuantity}
                                />
                            ))}
                        </View>
                    )}

                    {items.length > 0 && (
                        <CartOrderSummary vendorSummaries={vendorSummaries} total={total} />
                    )}
                    <View className="h-32" />
                </ScrollView>

                {items.length > 0 && (
                    <CartCheckoutBar total={total} onCheckout={handleCheckout} loading={checking} />
                )}

                <ShopClosedModal
                    shops={closedShops}
                    when="checkout"
                    onClose={() => setClosedShops(null)}
                    onContinueWithout={
                        someShopsOpen
                            ? () => {
                                  setClosedShops(null);
                                  proceed(closedIds);
                              }
                            : undefined
                    }
                />

                <MinimumOrderNotMetModal
                    open={minimumOpen}
                    vendors={blockedVendors}
                    onClose={() => setMinimumOpen(false)}
                    onCheckoutWithout={proceedWithoutBlocked}
                />
            </SafeAreaView>
        </AppBackground>
    );
}
