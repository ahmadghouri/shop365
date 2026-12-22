import { useEffect, useMemo, useState } from 'react';
import { Alert, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQueryClient } from '@tanstack/react-query';
import { Package } from 'lucide-react-native';
import { AppBackground } from '@/components/AppBackground';
import { PageHeader } from '@/components/reusable/PageHeader';
import { OrderSuccessModal } from '@/components/orders/OrderSuccessModal';
import { AddAddressModal } from '@/components/AddAddressModal';
import {
    AddressSection,
    BillSection,
    CheckoutBanner,
    PaymentSection,
    PlaceOrderBar,
    ShopsSection,
    isBelowMinimum,
    paymentReady,
    usePaymentProof,
    type CheckoutVendor,
    type PaymentId,
} from '@/components/checkout/CheckoutSections';
import { VoucherSection, useCheckoutVoucher } from '@/components/checkout/VoucherSection';
import { useKeyboardAwareScroll } from '@/lib/useKeyboardAwareScroll';
import { useAddresses } from '@/api/addresses/useAddressQueries';
import type { Address } from '@/api/addresses/address.service';
import { useMonthlyGrocerySummary } from '@/api/monthly-grocery/useMonthlyGroceryQueries';
import { ShopClosedModal, closedShopsFromError, fetchClosedShops, type ClosedShop } from '@/components/checkout/ShopClosedModal';
import {
    getMonthlyProductImage,
    placeMonthlyPackageOrder,
    updateMonthlyGroceryAddress,
    type MonthlyGroceryCard,
} from '@/api/monthly-grocery/monthly-grocery.service';

type MonthlyPackageCheckoutPageProps = {
    card: MonthlyGroceryCard;
    onBack: () => void;
    /** Called after the order is placed and the customer taps "View orders". */
    onViewOrders: () => void;
    /** Called after the order is placed and the customer taps "Continue". */
    onDone: () => void;
};

export function MonthlyPackageCheckoutPage({ card, onBack, onViewOrders, onDone }: MonthlyPackageCheckoutPageProps) {
    const queryClient = useQueryClient();
    const { data: addresses = [] } = useAddresses();
    const { data: summary, isLoading: summaryLoading } = useMonthlyGrocerySummary(card._id);

    const packageAddressId =
        typeof card.address_id === 'object' && card.address_id ? card.address_id._id : card.address_id || '';

    const [addressId, setAddressId] = useState('');
    const [payment, setPayment] = useState<PaymentId>('cod');
    const proof = usePaymentProof();
    // Keep the voucher code box above the keyboard.
    const { keyboard, scrollProps } = useKeyboardAwareScroll();
    const [placing, setPlacing] = useState(false);
    const [showSuccess, setShowSuccess] = useState(false);
    const [closedShops, setClosedShops] = useState<ClosedShop[] | null>(null);
    const [showAddAddress, setShowAddAddress] = useState(false);

    // Pick the package's saved address, else the active one, else the first.
    useEffect(() => {
        if (addressId || !addresses.length) return;
        const preferred =
            addresses.find((a) => a._id === packageAddressId) || addresses.find((a) => a.is_active) || addresses[0];
        setAddressId(preferred._id);
    }, [addresses, addressId, packageAddressId]);

    const items = useMemo(() => card.items.filter((i) => i.product_id), [card.items]);
    const itemCount = items.reduce((s, i) => s + i.quantity, 0);

    const vendors: CheckoutVendor[] = (summary?.vendors ?? []).map((v) => ({
        id: String(v.business_id),
        name: v.name,
        subtotal: v.subtotal,
        deliveryFee: v.delivery_fee,
        minimumOrder: v.minimum_order,
    }));
    const subtotal = summary?.subtotal ?? 0;

    // Warn as soon as the page opens if a shop in this package is closed.
    const [closedWhen, setClosedWhen] = useState<'order' | 'checkout'>('order');
    const vendorIdsKey = vendors.map((v) => v.id).sort().join(',');
    useEffect(() => {
        if (!vendorIdsKey) return;
        let active = true;
        fetchClosedShops(vendorIdsKey.split(',')).then((closed) => {
            if (active && closed.length) {
                setClosedWhen('checkout');
                setClosedShops(closed);
            }
        });
        return () => {
            active = false;
        };
    }, [vendorIdsKey]);
    const delivery = summary?.delivery ?? 0;
    const voucher = useCheckoutVoucher(vendors);
    const total = (summary?.total ?? subtotal + delivery) - voucher.discount;
    const canPlace = !!addressId && !!items.length && !vendors.some(isBelowMinimum) && paymentReady(payment, proof) && !summaryLoading;

    const handlePlaceOrder = async () => {
        setPlacing(true);
        try {
            // Remember the address on the package for next month (best effort).
            if (addressId !== packageAddressId) {
                updateMonthlyGroceryAddress(card._id, addressId).catch(() => {});
            }
            await placeMonthlyPackageOrder(card._id, {
                address_id: addressId,
                payment_method: payment,
                payment_screenshot: payment === 'cod' ? undefined : proof.url,
                voucher_code: voucher.code,
            });
            queryClient.invalidateQueries({ queryKey: ['orders'] });
            queryClient.invalidateQueries({ queryKey: ['myVouchers'] });
            setShowSuccess(true);
        } catch (err: any) {
            // The voucher may have expired or been used meanwhile: show the current list.
            if (voucher.code) voucher.refresh();
            const closed = closedShopsFromError(err);
            if (closed) {
                setClosedWhen('order');
                setClosedShops(closed);
                return;
            }
            Alert.alert('Could not place order', err?.response?.data?.message || err?.message || 'Please try again.');
        } finally {
            setPlacing(false);
        }
    };

    return (
        <AppBackground>
            <SafeAreaView className="flex-1" edges={['top', 'left', 'right']}>
                <PageHeader title="Checkout" subtitle={`Monthly package · ${card.name}`} onBack={onBack} />

                <ScrollView
                    {...scrollProps}
                    className="flex-1"
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 24 + keyboard, gap: 18 }}
                >
                    <CheckoutBanner
                        Icon={Package}
                        title={card.name}
                        subtitle={`${items.length} product${items.length === 1 ? '' : 's'} · ${itemCount} item${itemCount === 1 ? '' : 's'}${vendors.length > 1 ? ` · ${vendors.length} shops` : ''}`}
                        images={items.map((i) => getMonthlyProductImage(i.product_id))}
                    />
                    <AddressSection
                        addresses={addresses}
                        selectedId={addressId}
                        onSelect={setAddressId}
                        onAddNew={() => setShowAddAddress(true)}
                    />
                    <ShopsSection vendors={vendors} loading={summaryLoading} />
                    <PaymentSection value={payment} onChange={setPayment} proof={proof} />
                    <VoucherSection voucher={voucher} />
                    <BillSection subtotal={subtotal} delivery={delivery} discount={voucher.discount} total={total} />
                </ScrollView>

                <PlaceOrderBar total={total} enabled={canPlace} placing={placing} onPress={handlePlaceOrder} />
            </SafeAreaView>

            <ShopClosedModal shops={closedShops} when={closedWhen} onClose={() => setClosedShops(null)} />

            <OrderSuccessModal
                visible={showSuccess}
                onViewOrders={() => {
                    setShowSuccess(false);
                    onViewOrders();
                }}
                onContinue={() => {
                    setShowSuccess(false);
                    onDone();
                }}
            />

            <AddAddressModal
                visible={showAddAddress}
                onClose={() => setShowAddAddress(false)}
                editingAddress={null}
                onSaved={(address: Address) => {
                    setAddressId(address._id);
                    setShowAddAddress(false);
                }}
            />
        </AppBackground>
    );
}
