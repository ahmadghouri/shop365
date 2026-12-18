/**
 * Building blocks shared by the cart checkout and the monthly package checkout,
 * so both screens look and behave the same.
 */
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Alert, Image, Pressable, Text, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import {
    AlertCircle,
    Banknote,
    Check,
    ImagePlus,
    Landmark,
    MapPin,
    Plus,
    Store,
    Wallet,
    X,
    type LucideIcon,
} from 'lucide-react-native';
import { GlassCard } from '@/components/reusable/GlassCard';
import { GradientPill } from '@/components/reusable/GradientPill';
import type { Address } from '@/api/addresses/address.service';
import { uploadPaymentScreenshot } from '@/api/orders/order.service';

// ponytail: payment accounts hardcoded — move to admin config when the backend supports it
export const PAYMENT_METHODS = [
    { id: 'cod', name: 'Cash on Delivery', detail: 'Pay the rider when your order arrives', Icon: Banknote },
    { id: 'jazzcash', name: 'JazzCash', detail: 'Muhammad Abbas · 03276691880', Icon: Wallet },
    { id: 'meezan', name: 'Meezan Bank', detail: 'Muhammad Abbas · 57010112760130', Icon: Landmark },
] as const;

export type PaymentId = (typeof PAYMENT_METHODS)[number]['id'];

export type CheckoutVendor = {
    id: string;
    name: string;
    subtotal: number;
    deliveryFee: number;
    minimumOrder: number;
};

export const rs = (n: number) => `Rs ${Math.round(n).toLocaleString()}`;

/**
 * Payment screenshot for JazzCash / bank transfers: pick from the gallery and
 * upload right away, so "Place Order" only has to send the URL.
 */
export function usePaymentProof() {
    const [localUri, setLocalUri] = useState('');
    const [url, setUrl] = useState('');
    const [uploading, setUploading] = useState(false);

    const pick = async () => {
        const { granted } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!granted) {
            Alert.alert('Permission needed', 'Allow photo access to upload your payment screenshot.');
            return;
        }
        const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });
        if (result.canceled || !result.assets?.length) return;
        const uri = result.assets[0].uri;
        setLocalUri(uri);
        setUrl('');
        setUploading(true);
        try {
            setUrl(await uploadPaymentScreenshot(uri));
        } catch {
            setLocalUri('');
            Alert.alert('Upload failed', 'Could not upload the screenshot. Please try again.');
        } finally {
            setUploading(false);
        }
    };

    const clear = () => {
        setLocalUri('');
        setUrl('');
    };

    return { localUri, url, uploading, pick, clear };
}

export type PaymentProof = ReturnType<typeof usePaymentProof>;

/** True when the chosen payment method has everything it needs. */
export const paymentReady = (method: PaymentId, proof: PaymentProof) =>
    method === 'cod' || (!!proof.url && !proof.uploading);

export const isBelowMinimum = (v: CheckoutVendor) => v.minimumOrder > 0 && v.subtotal < v.minimumOrder;

export function SectionTitle({ icon, title, right }: { icon: ReactNode; title: string; right?: ReactNode }) {
    return (
        <View className="mb-3 flex-row items-center">
            <View className="mr-2 h-8 w-8 items-center justify-center rounded-full bg-amber-100">{icon}</View>
            <Text className="flex-1 text-base font-lufga-semibold text-slate-900">{title}</Text>
            {right}
        </View>
    );
}

export function Radio({ selected }: { selected: boolean }) {
    return (
        <View
            className={`h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${
                selected ? 'border-[#EAB308] bg-[#EAB308]' : 'border-slate-300 bg-white'
            }`}
        >
            {selected ? <Check size={14} color="#fff" strokeWidth={3} /> : null}
        </View>
    );
}

/** Dark navy banner at the top: icon, title, subtitle and up to 4 round product thumbnails. */
export function CheckoutBanner({
    Icon,
    title,
    subtitle,
    images,
}: {
    Icon: LucideIcon;
    title: string;
    subtitle: string;
    images: (string | undefined)[];
}) {
    return (
        <GradientPill className="rounded-3xl" colors={['#1F2B3D', '#2E3F5A']}>
            <View className="flex-row items-center p-4">
                <View className="mr-3 h-12 w-12 items-center justify-center rounded-2xl bg-[#EAB308]">
                    <Icon size={24} color="#1F2B3D" />
                </View>
                <View className="flex-1 min-w-0">
                    <Text className="text-lg font-lufga-bold text-white" numberOfLines={1}>
                        {title}
                    </Text>
                    <Text className="mt-0.5 text-xs font-lufga text-slate-300" numberOfLines={1}>
                        {subtitle}
                    </Text>
                </View>
                <View className="flex-row">
                    {images.slice(0, 4).map((uri, idx) => (
                        <View
                            key={idx}
                            style={{ marginLeft: idx ? -12 : 0, zIndex: 10 - idx }}
                            className="h-10 w-10 items-center justify-center overflow-hidden rounded-full border-2 border-[#1F2B3D] bg-white"
                        >
                            {uri ? (
                                <Image source={{ uri }} style={{ width: 30, height: 30 }} resizeMode="contain" />
                            ) : (
                                <Icon size={16} color="#94a3b8" />
                            )}
                        </View>
                    ))}
                </View>
            </View>
        </GradientPill>
    );
}

export function AddressSection({
    addresses,
    selectedId,
    onSelect,
    onAddNew,
}: {
    addresses: Address[];
    selectedId: string;
    onSelect: (id: string) => void;
    onAddNew: () => void;
}) {
    return (
        <View>
            <SectionTitle
                icon={<MapPin size={16} color="#b77900" />}
                title="Deliver to"
                right={
                    <Pressable
                        className="flex-row items-center rounded-full bg-white/70 px-3 py-1.5 active:opacity-70"
                        onPress={onAddNew}
                    >
                        <Plus size={14} color="#b77900" />
                        <Text className="ml-1 text-xs font-lufga-semibold text-amber-700">New</Text>
                    </Pressable>
                }
            />
            {addresses.length === 0 ? (
                <Pressable onPress={onAddNew}>
                    <GlassCard variant="light" className="rounded-3xl">
                        <View className="flex-row items-center p-4">
                            <View className="mr-3 h-10 w-10 items-center justify-center rounded-full bg-amber-100">
                                <Plus size={18} color="#b77900" />
                            </View>
                            <Text className="flex-1 font-lufga-semibold text-slate-800">Add a delivery address</Text>
                        </View>
                    </GlassCard>
                </Pressable>
            ) : (
                <View style={{ gap: 10 }}>
                    {addresses.map((addr) => {
                        const selected = addr._id === selectedId;
                        return (
                            <Pressable key={addr._id} onPress={() => onSelect(addr._id)}>
                                <GlassCard
                                    variant="light"
                                    className={`rounded-3xl ${selected ? 'border-2 border-[#EAB308]' : ''}`}
                                >
                                    <View className="flex-row items-center p-4">
                                        <View
                                            className={`mr-3 h-10 w-10 items-center justify-center rounded-full ${
                                                selected ? 'bg-amber-100' : 'bg-slate-100'
                                            }`}
                                        >
                                            <MapPin size={18} color={selected ? '#b77900' : '#64748b'} />
                                        </View>
                                        <View className="mr-3 flex-1 min-w-0">
                                            <Text className="font-lufga-semibold text-slate-900" numberOfLines={1}>
                                                {addr.label}
                                            </Text>
                                            <Text className="mt-0.5 text-xs font-lufga text-slate-500" numberOfLines={2}>
                                                {addr.address}
                                            </Text>
                                        </View>
                                        <Radio selected={selected} />
                                    </View>
                                </GlassCard>
                            </Pressable>
                        );
                    })}
                </View>
            )}
        </View>
    );
}

export function ShopsSection({ vendors, loading = false }: { vendors: CheckoutVendor[]; loading?: boolean }) {
    return (
        <View>
            <SectionTitle
                icon={<Store size={16} color="#b77900" />}
                title={vendors.length > 1 ? 'From these shops' : 'From'}
            />
            <GlassCard variant="light" className="rounded-3xl">
                <View className="px-4 py-2">
                    {loading ? (
                        <ActivityIndicator color="#EAB308" style={{ paddingVertical: 16 }} />
                    ) : (
                        vendors.map((v, idx) => (
                            <View
                                key={v.id}
                                className={`py-3 ${idx < vendors.length - 1 ? 'border-b border-slate-100' : ''}`}
                            >
                                <View className="flex-row items-center justify-between">
                                    <Text className="mr-3 flex-1 font-lufga-semibold text-slate-900" numberOfLines={1}>
                                        {v.name}
                                    </Text>
                                    <Text className="font-lufga-semibold text-slate-900">{rs(v.subtotal)}</Text>
                                </View>
                                <Text className="mt-0.5 text-xs font-lufga text-slate-500">
                                    Delivery {v.deliveryFee > 0 ? rs(v.deliveryFee) : 'free'}
                                </Text>
                                {isBelowMinimum(v) ? (
                                    <View className="mt-2 flex-row items-center rounded-xl bg-red-50 px-3 py-2">
                                        <AlertCircle size={14} color="#dc2626" />
                                        <Text className="ml-2 flex-1 text-xs font-lufga text-red-600">
                                            Minimum order {rs(v.minimumOrder)}, add {rs(v.minimumOrder - v.subtotal)} more
                                            from this shop.
                                        </Text>
                                    </View>
                                ) : null}
                            </View>
                        ))
                    )}
                </View>
            </GlassCard>
            {vendors.length > 1 ? (
                <Text className="mt-2 px-1 text-xs font-lufga text-slate-500">
                    Each shop delivers its part separately, so you'll get {vendors.length} orders.
                </Text>
            ) : null}
        </View>
    );
}

export function PaymentSection({
    value,
    onChange,
    proof,
}: {
    value: PaymentId;
    onChange: (id: PaymentId) => void;
    proof: PaymentProof;
}) {
    return (
        <View>
            <SectionTitle icon={<Wallet size={16} color="#b77900" />} title="Payment method" />
            <GlassCard variant="light" className="rounded-3xl">
                <View className="px-4 py-1">
                    {PAYMENT_METHODS.map(({ id, name, detail, Icon }, idx) => {
                        const selected = value === id;
                        return (
                            <Pressable
                                key={id}
                                onPress={() => onChange(id)}
                                className={`flex-row items-center py-3 ${
                                    idx < PAYMENT_METHODS.length - 1 ? 'border-b border-slate-100' : ''
                                }`}
                            >
                                <View
                                    className={`mr-3 h-10 w-10 items-center justify-center rounded-2xl ${
                                        selected ? 'bg-amber-100' : 'bg-slate-100'
                                    }`}
                                >
                                    <Icon size={18} color={selected ? '#b77900' : '#64748b'} />
                                </View>
                                <View className="mr-3 flex-1 min-w-0">
                                    <Text className="font-lufga-semibold text-slate-900">{name}</Text>
                                    <Text className="mt-0.5 text-xs font-lufga text-slate-500" numberOfLines={1}>
                                        {detail}
                                    </Text>
                                </View>
                                <Radio selected={selected} />
                            </Pressable>
                        );
                    })}
                </View>
            </GlassCard>
            {value !== 'cod' ? (
                <View className="mt-3">
                    <Text className="mb-2 px-1 text-xs leading-5 font-lufga text-slate-500">
                        Send the total to the {value === 'jazzcash' ? 'JazzCash' : 'Meezan Bank'} account above, then
                        upload a screenshot of the payment.
                    </Text>
                    {proof.localUri ? (
                        <GlassCard variant="light" className="rounded-3xl">
                            <View className="flex-row items-center p-3">
                                <View className="mr-3 h-16 w-16 overflow-hidden rounded-2xl bg-slate-100">
                                    <Image source={{ uri: proof.localUri }} style={{ width: 64, height: 64 }} resizeMode="cover" />
                                    {proof.uploading ? (
                                        <View className="absolute inset-0 items-center justify-center bg-black/40">
                                            <ActivityIndicator color="#fff" />
                                        </View>
                                    ) : null}
                                </View>
                                <View className="mr-3 flex-1 min-w-0">
                                    <Text className="font-lufga-semibold text-slate-900">Payment screenshot</Text>
                                    <Text
                                        className={`mt-0.5 text-xs font-lufga ${proof.uploading ? 'text-slate-500' : 'text-emerald-600'}`}
                                    >
                                        {proof.uploading ? 'Uploading…' : 'Uploaded ✓'}
                                    </Text>
                                    {!proof.uploading ? (
                                        <Pressable onPress={proof.pick} hitSlop={6}>
                                            <Text className="mt-1 text-xs font-lufga-semibold text-amber-700">Change</Text>
                                        </Pressable>
                                    ) : null}
                                </View>
                                {!proof.uploading ? (
                                    <Pressable
                                        onPress={proof.clear}
                                        hitSlop={8}
                                        className="h-9 w-9 items-center justify-center rounded-full bg-red-50 active:opacity-70"
                                    >
                                        <X size={16} color="#dc2626" />
                                    </Pressable>
                                ) : null}
                            </View>
                        </GlassCard>
                    ) : (
                        <Pressable
                            onPress={proof.pick}
                            className="items-center rounded-3xl border-2 border-dashed border-amber-300 bg-amber-50/80 px-4 py-5 active:opacity-70"
                        >
                            <View className="mb-2 h-11 w-11 items-center justify-center rounded-full bg-amber-100">
                                <ImagePlus size={20} color="#b77900" />
                            </View>
                            <Text className="font-lufga-semibold text-slate-900">Upload payment screenshot</Text>
                            <Text className="mt-0.5 text-xs font-lufga text-slate-500">Required for {value === 'jazzcash' ? 'JazzCash' : 'bank transfer'}</Text>
                        </Pressable>
                    )}
                </View>
            ) : null}
        </View>
    );
}

export function BillSection({
    subtotal,
    delivery,
    discount = 0,
    total,
}: {
    subtotal: number;
    delivery: number;
    discount?: number;
    total: number;
}) {
    return (
        <GlassCard variant="light" className="rounded-3xl">
            <View className="p-4">
                <Text className="mb-3 text-base font-lufga-semibold text-slate-900">Bill details</Text>
                <View className="flex-row justify-between py-1">
                    <Text className="text-sm font-lufga text-slate-500">Items total</Text>
                    <Text className="text-sm font-lufga-semibold text-slate-900">{rs(subtotal)}</Text>
                </View>
                <View className="flex-row justify-between py-1">
                    <Text className="text-sm font-lufga text-slate-500">Delivery charges</Text>
                    <Text className={`text-sm font-lufga-semibold ${delivery > 0 ? 'text-slate-900' : 'text-emerald-600'}`}>
                        {delivery > 0 ? rs(delivery) : 'Free'}
                    </Text>
                </View>
                {discount > 0 ? (
                    <View className="flex-row justify-between py-1">
                        <Text className="text-sm font-lufga text-slate-500">Voucher</Text>
                        <Text className="text-sm font-lufga-semibold text-emerald-600">− {rs(discount)}</Text>
                    </View>
                ) : null}
                <View className="mt-3 flex-row items-center justify-between border-t border-dashed border-slate-200 pt-3">
                    <Text className="text-base font-lufga-semibold text-slate-900">To pay</Text>
                    <Text className="text-xl font-lufga-bold text-slate-950">{rs(total)}</Text>
                </View>
            </View>
        </GlassCard>
    );
}

export function PlaceOrderBar({
    total,
    enabled,
    placing,
    onPress,
}: {
    total: number;
    enabled: boolean;
    placing: boolean;
    onPress: () => void;
}) {
    return (
        <View className="flex-row items-center border-t border-slate-100 bg-white/90 px-5 pb-6 pt-3">
            <View className="mr-4">
                <Text className="text-xs font-lufga text-slate-500">Total</Text>
                <Text className="text-xl font-lufga-bold text-slate-950">{rs(total)}</Text>
            </View>
            <GradientPill
                className="h-14 flex-1 rounded-full"
                colors={enabled ? ['#FCD34D', '#EAB308'] : ['#e2e8f0', '#cbd5e1']}
            >
                <Pressable
                    className="flex-1 flex-row items-center justify-center active:opacity-80"
                    disabled={!enabled || placing}
                    onPress={onPress}
                >
                    {placing ? (
                        <ActivityIndicator color="#1F2B3D" />
                    ) : (
                        <Text className={`text-base font-lufga-bold ${enabled ? 'text-slate-900' : 'text-slate-500'}`}>
                            Place Order
                        </Text>
                    )}
                </Pressable>
            </GradientPill>
        </View>
    );
}
