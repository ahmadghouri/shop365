import { useEffect, useState } from 'react';
import { Alert, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ShoppingBag } from 'lucide-react-native';
import { useQueryClient } from '@tanstack/react-query';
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
import { useCartStore } from '@/lib/cartStore';
import { placeOrder } from '@/api/orders/order.service';
import { ShopClosedModal, closedShopsFromError, fetchClosedShops, type ClosedShop } from '@/components/checkout/ShopClosedModal';
import type { Address } from '@/api/addresses/address.service';

type CheckoutPageProps = {
    onBack?: () => void;
    onSuccess?: () => void;
    excludeVendorIds?: string[];
};

export function CheckoutPage({ onBack, onSuccess, excludeVendorIds = [] }: CheckoutPageProps) {
    const { data: addresses = [] } = useAddresses();
    const { items: cartItems, getVendorSummaries, loadCart } = useCartStore();
    const queryClient = useQueryClient();

    const [selectedAddressId, setSelectedAddressId] = useState<string>(
        addresses.find((a) => a.is_active)?._id || addresses[0]?._id || ''
    );
    // Addresses load after the first render, so pick one once they arrive
    // (the default/active one, else the first) if nothing is selected yet.
    useEffect(() => {
        if (!addresses.length || selectedAddressId) return;
        setSelectedAddressId(addresses.find((a) => a.is_active)?._id || addresses[0]._id);
    }, [addresses, selectedAddressId]);

    const [payment, setPayment] = useState<PaymentId>('cod');
    const proof = usePaymentProof();
    // Keep the voucher code box above the keyboard.
    const { keyboard, scrollProps } = useKeyboardAwareScroll();
    const [placing, setPlacing] = useState(false);
    const [showSuccess, setShowSuccess] = useState(false);
    const [closedShops, setClosedShops] = useState<ClosedShop[] | null>(null);
    const [showAddressModal, setShowAddressModal] = useState(false);

    const excludeSet = new Set(excludeVendorIds);
    const vendors: CheckoutVendor[] = getVendorSummaries()
        .filter((v) => !excludeSet.has(v.businessId))
        .map((v) => ({
            id: v.businessId,
            name: v.name,
            subtotal: v.subtotal,
            deliveryFee: v.deliveryFee,
            minimumOrder: v.minimumOrder,
        }));
    const orderItems = cartItems.filter((i) => !excludeSet.has(i.businessId || i.store || 'unknown'));
    const itemCount = orderItems.reduce((s, i) => s + i.quantity, 0);
    const subtotal = vendors.reduce((sum, v) => sum + v.subtotal, 0);
    const delivery = vendors.reduce((sum, v) => sum + v.deliveryFee, 0);
    const voucher = useCheckoutVoucher(vendors);
    const total = subtotal - voucher.discount + delivery;
    const canPlace = !!selectedAddressId && vendors.length > 0 && !vendors.some(isBelowMinimum) && paymentReady(payment, proof);

    // Warn as soon as the page opens if a shop in this order is closed.
    const [closedWhen, setClosedWhen] = useState<'order' | 'checkout'>('order');
    const vendorIdsKey = vendors.map((v) => v.id).sort().join(',');
    useEffect(() => {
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

    const handlePlaceOrder = async () => {
        setPlacing(true);
        try {
            await placeOrder({
                address_id: selectedAddressId,
                payment_method: payment,
                payment_screenshot: payment === 'cod' ? undefined : proof.url,
                voucher_code: voucher.code,
                excluded_business_ids: excludeSet.size > 0 ? [...excludeSet] : undefined,
            });
            await loadCart();
            // Refresh the order history so the new order shows up immediately.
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
            Alert.alert(
                'Could not place order',
                err?.response?.data?.message || err?.message || 'Please try again.'
            );
        } finally {
            setPlacing(false);
        }
    };

    return (
        <AppBackground>
            <SafeAreaView className="flex-1" edges={['top', 'left', 'right']}>
                <PageHeader
                    title="Checkout"
                    subtitle={`${itemCount} item${itemCount === 1 ? '' : 's'} in your order`}
                    onBack={onBack}
                />

                <ScrollView
                    {...scrollProps}
                    className="flex-1"
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 24 + keyboard, gap: 18 }}
                >
                    <CheckoutBanner
                        Icon={ShoppingBag}
                        title="Your order"
                        subtitle={`${orderItems.length} product${orderItems.length === 1 ? '' : 's'} · ${itemCount} item${itemCount === 1 ? '' : 's'}${vendors.length > 1 ? ` · ${vendors.length} shops` : ''}`}
                        images={orderItems.map((i) => i.imageUri)}
                    />
                    <AddressSection
                        addresses={addresses}
                        selectedId={selectedAddressId}
                        onSelect={setSelectedAddressId}
                        onAddNew={() => setShowAddressModal(true)}
                    />
                    <ShopsSection vendors={vendors} />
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
                    onSuccess?.();
                }}
                onContinue={() => {
                    setShowSuccess(false);
                    onSuccess?.();
                }}
            />

            <AddAddressModal
                visible={showAddressModal}
                onClose={() => setShowAddressModal(false)}
                editingAddress={null}
                onSaved={(address: Address) => {
                    setSelectedAddressId(address._id);
                    setShowAddressModal(false);
                }}
            />
        </AppBackground>
    );
}
