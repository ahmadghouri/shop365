import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Check, Minus, Plus, X } from 'lucide-react-native';
import { GradientPill } from './GradientPill';
import { useCartStore } from '@/lib/cartStore';

/** Raw product from the API (the parts the popup needs). */
export type QuickAddProduct = {
    _id?: string;
    id?: string;
    title?: string;
    price?: number;
    discount?: number;
    discount_type?: string;
    sizes?: { _id?: string; name?: string; price?: number }[];
    extras?: { _id?: string; name?: string; price?: number }[];
};

/** True when "+" must ask for a size / extras first. */
export const needsChoice = (p?: QuickAddProduct | null) =>
    !!p && ((p.sizes?.length ?? 0) > 0 || (p.extras?.length ?? 0) > 0);

type Props = {
    product: QuickAddProduct | null;
    store: string;
    image?: any;
    imageUri?: string;
    onClose: () => void;
    onAdded?: () => void;
};

const fmt = (n: number) => Math.round(n || 0).toLocaleString();

/** Same discount rule as the product page, the website and the backend. */
function discounted(price: number, p: QuickAddProduct) {
    const d = Number(p.discount) || 0;
    if (!d) return price;
    return Math.max(0, p.discount_type === 'flat' ? price - d : price - (price * d) / 100);
}

/** Quick "+" for products with sizes/extras: pick a size, quantity, add to cart. */
export function QuickAddSheet({ product, store, image, imageUri, onClose, onAdded }: Props) {
    const insets = useSafeAreaInsets();
    const addItem = useCartStore((s) => s.addItem);

    const sizes = useMemo(
        () =>
            (product?.sizes || []).map((s, i) => {
                const base = Number(s.price || 0);
                return { id: String(s._id || `${s.name}-${i}`), name: String(s.name || ''), base, price: discounted(base, product!) };
            }),
        [product]
    );
    const extras = useMemo(
        () =>
            (product?.extras || [])
                .map((e, i) => ({ id: String(e._id || `${e.name}-${i}`), name: String(e.name || '').trim(), price: Number(e.price) }))
                .filter((e) => e.name && Number.isFinite(e.price) && e.price >= 0),
        [product]
    );

    const [sizeId, setSizeId] = useState('');
    const [extraIds, setExtraIds] = useState<string[]>([]);
    const [quantity, setQuantity] = useState(1);
    const [adding, setAdding] = useState(false);

    // Fresh choice each time a product opens; first size pre-selected.
    useEffect(() => {
        if (!product) return;
        setSizeId(sizes[0]?.id || '');
        setExtraIds([]);
        setQuantity(1);
    }, [product, sizes]);

    const size = sizes.find((s) => s.id === sizeId);
    const chosenExtras = extras.filter((e) => extraIds.includes(e.id));
    const unit =
        (size ? size.price : product ? discounted(Number(product.price || 0), product) : 0) +
        chosenExtras.reduce((s, e) => s + e.price, 0);
    const total = unit * quantity;

    const close = () => {
        if (!adding) onClose();
    };
    const toggleExtra = (id: string) =>
        setExtraIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));

    const add = async () => {
        if (!product || (sizes.length && !size)) return;
        setAdding(true);
        try {
            await addItem({
                productId: String(product._id || product.id),
                name: product.title || 'Product',
                store,
                price: unit,
                quantity,
                image,
                imageUri,
                variant: size ? { id: size.id, name: size.name, price: size.price } : undefined,
                extras: chosenExtras.map(({ id, name, price }) => ({ id, name, price })),
            });
            onAdded?.();
            onClose();
        } catch (err: any) {
            Alert.alert('Could not add to cart', err?.response?.data?.message || 'Please try again.');
        } finally {
            setAdding(false);
        }
    };

    return (
        <Modal visible={!!product} transparent animationType="slide" onRequestClose={close} statusBarTranslucent navigationBarTranslucent>
            <View className="flex-1 justify-end">
                <Pressable className="absolute inset-0 bg-black/40" onPress={close} accessibilityLabel="Close" />
                <View
                    className="max-h-[85%] rounded-t-[28px] bg-white px-6 pt-6"
                    style={{ paddingBottom: Math.max(insets.bottom, 16) + 8 }}
                >
                    <View className="flex-row items-start justify-between" style={{ gap: 12 }}>
                        <View className="flex-1">
                            <Text className="font-lufga-semibold text-xl text-app-dark" numberOfLines={1}>
                                {product?.title}
                            </Text>
                            {sizes.length > 0 && (
                                <Text className="mt-1 font-lufga-semibold text-xs uppercase tracking-wide text-slate-500">
                                    Choose a size
                                </Text>
                            )}
                        </View>
                        <Pressable
                            onPress={close}
                            className="h-10 w-10 items-center justify-center rounded-full bg-slate-100 active:opacity-70"
                            accessibilityRole="button"
                            accessibilityLabel="Close"
                            hitSlop={6}
                        >
                            <X size={18} color="#64748b" />
                        </Pressable>
                    </View>

                    <ScrollView className="mt-1" bounces={false} showsVerticalScrollIndicator={false}>
                        {sizes.map((s, i) => {
                            const on = s.id === sizeId;
                            return (
                                <Pressable
                                    key={s.id}
                                    onPress={() => setSizeId(s.id)}
                                    accessibilityRole="radio"
                                    accessibilityState={{ checked: on }}
                                    className={`flex-row items-center py-3.5 active:opacity-70 ${i < sizes.length - 1 ? 'border-b border-slate-100' : ''}`}
                                    style={{ gap: 12 }}
                                >
                                    <View
                                        className={`h-5 w-5 items-center justify-center rounded-full border-2 ${on ? 'border-[#EAB308]' : 'border-slate-300'}`}
                                    >
                                        {on && <View className="h-2.5 w-2.5 rounded-full bg-[#EAB308]" />}
                                    </View>
                                    <Text className={`flex-1 font-lufga text-[15px] ${on ? 'text-app-dark' : 'text-slate-600'}`}>
                                        {s.name}
                                    </Text>
                                    {s.price < s.base && (
                                        <Text className="font-lufga text-xs text-slate-400 line-through">Rs {fmt(s.base)}</Text>
                                    )}
                                    <Text className="font-lufga-semibold text-sm text-slate-700">Rs {fmt(s.price)}</Text>
                                </Pressable>
                            );
                        })}

                        {extras.length > 0 && (
                            <>
                                <Text className="mt-4 font-lufga-semibold text-xs uppercase tracking-wide text-slate-500">
                                    Add extras
                                </Text>
                                {extras.map((e, i) => {
                                    const on = extraIds.includes(e.id);
                                    return (
                                        <Pressable
                                            key={e.id}
                                            onPress={() => toggleExtra(e.id)}
                                            accessibilityRole="checkbox"
                                            accessibilityState={{ checked: on }}
                                            className={`flex-row items-center py-3.5 active:opacity-70 ${i < extras.length - 1 ? 'border-b border-slate-100' : ''}`}
                                            style={{ gap: 12 }}
                                        >
                                            <View
                                                className={`h-5 w-5 items-center justify-center rounded-md border-2 ${on ? 'border-[#EAB308] bg-[#EAB308]' : 'border-slate-300'}`}
                                            >
                                                {on && <Check size={13} color="#111827" strokeWidth={3} />}
                                            </View>
                                            <Text className={`flex-1 font-lufga text-[15px] ${on ? 'text-app-dark' : 'text-slate-600'}`}>
                                                {e.name}
                                            </Text>
                                            <Text className="font-lufga-semibold text-sm text-slate-700">+ Rs {fmt(e.price)}</Text>
                                        </Pressable>
                                    );
                                })}
                            </>
                        )}
                    </ScrollView>

                    <View className="mt-4 flex-row items-center" style={{ gap: 16 }}>
                        <View className="flex-row items-center" style={{ gap: 12 }}>
                            <Pressable
                                onPress={() => setQuantity((q) => Math.max(1, q - 1))}
                                disabled={quantity <= 1}
                                className={`h-10 w-10 items-center justify-center rounded-full bg-app-dark active:opacity-80 ${quantity <= 1 ? 'opacity-40' : ''}`}
                                accessibilityLabel="Decrease quantity"
                            >
                                <Minus size={16} color="#fff" />
                            </Pressable>
                            <Text className="w-5 text-center font-lufga-semibold text-base text-app-dark">{quantity}</Text>
                            <Pressable
                                onPress={() => setQuantity((q) => q + 1)}
                                className="h-10 w-10 items-center justify-center rounded-full bg-app-dark active:opacity-80"
                                accessibilityLabel="Increase quantity"
                            >
                                <Plus size={16} color="#fff" />
                            </Pressable>
                        </View>
                        <GradientPill className={`h-12 flex-1 rounded-2xl ${adding ? 'opacity-70' : ''}`}>
                            <Pressable
                                onPress={add}
                                disabled={adding}
                                className="h-full w-full flex-row items-center justify-center active:opacity-80"
                                accessibilityRole="button"
                            >
                                {adding ? (
                                    <ActivityIndicator color="#111827" />
                                ) : (
                                    <Text className="font-lufga-semibold text-base text-app-dark">
                                        Add to cart · Rs {fmt(total)}
                                    </Text>
                                )}
                            </Pressable>
                        </GradientPill>
                    </View>
                </View>
            </View>
        </Modal>
    );
}
