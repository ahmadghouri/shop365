import { useRef, useState } from 'react';
import { View, Text, Pressable, useWindowDimensions, Alert, type ViewInstance } from 'react-native';
import { Clock, Plus } from 'lucide-react-native';
import { GlassCard } from './GlassCard';
import { GradientPill } from './GradientPill';
import ProductShapeImage from './ProductShapeImage';
import { useCartStore } from '@/lib/cartStore';
import { flyToCart } from '@/lib/cartFly';
import { QuickAddSheet, needsChoice, type QuickAddProduct } from './QuickAddSheet';
import { ShopClosedModal, type ClosedShop } from '@/components/checkout/ShopClosedModal';

type ProductCardProps = {
    name: string;
    store: string;
    price: number;
    /** Original (pre-discount) price. When higher than `price`, a strikethrough + discount badge shows. */
    originalPrice?: number;
    /** Discount amount to show as a badge, e.g. 20 for "20% OFF". */
    discount?: number;
    discountType?: 'percentage' | 'flat';
    productId?: string;
    image?: any;
    imageUri?: string;
    onPress?: () => void;
    onAddToCart?: () => void;
    /** Raw API product. If it has sizes/extras, "+" opens the size popup first. */
    raw?: QuickAddProduct;
    /** Set when the product's shop can't take orders right now: the card shows "Closed" and "+" explains why. */
    closed?: ClosedShop | null;
};

/** Short line under the shop name on a closed card. */
function closedLine(shop: ClosedShop) {
    if (shop.reason === 'inactive') return 'Not taking orders';
    // Closed by the shop itself: its hours say nothing about when it opens again.
    if (shop.reason === 'outside_hours' && shop.opening_time) return `Opens ${shop.opening_time}`;
    return 'Closed for now';
}

export function ProductCard({
    name,
    store,
    price,
    originalPrice,
    discount = 0,
    discountType = 'percentage',
    productId,
    image,
    imageUri,
    onPress,
    onAddToCart,
    raw,
    closed,
}: ProductCardProps) {
    const { addItem } = useCartStore();
    const { width } = useWindowDimensions();
    const isSmallScreen = width < 380;
    const isTinyScreen = width < 340;
    const isUltraTinyScreen = width < 320;

    const [choosing, setChoosing] = useState(false);
    const [showClosed, setShowClosed] = useState(false);
    const picture = useRef<ViewInstance>(null);
    const fly = () => flyToCart(picture, imageUri ? { uri: imageUri } : image);

    const handleAddToCart = async () => {
        if (closed) {
            setShowClosed(true);
            return;
        }
        if (needsChoice(raw)) {
            setChoosing(true);
            return;
        }
        if (productId) {
            fly();
            try {
                await addItem({ productId, name, store, price, quantity: 1, image, imageUri, extras: [] });
            } catch (err: any) {
                Alert.alert('Could not add to cart', err?.response?.data?.message || 'Please try again.');
                return;
            }
        }
        onAddToCart?.();
    };

    const notchSize = isUltraTinyScreen ? 'w-[50px] h-[50px]' : isTinyScreen ? 'w-[56px] h-[56px]' : isSmallScreen ? 'w-[64px] h-[64px]' : 'w-[72px] h-[72px]';
    const notchRadius = isUltraTinyScreen ? 'rounded-[25px]' : isTinyScreen ? 'rounded-[28px]' : isSmallScreen ? 'rounded-[32px]' : 'rounded-[36px]';
    const btnSize = isUltraTinyScreen ? 'w-8 h-8' : isTinyScreen ? 'w-9 h-9' : isSmallScreen ? 'w-10 h-10' : 'w-12 h-12';
    const btnRadius = isUltraTinyScreen ? 'rounded-[16px]' : isTinyScreen ? 'rounded-[18px]' : isSmallScreen ? 'rounded-[20px]' : 'rounded-[24px]';
    const plusSize = isUltraTinyScreen ? 16 : isTinyScreen ? 18 : isSmallScreen ? 20 : 24;
    const nameFontSize = isUltraTinyScreen ? 'text-[13px]' : isTinyScreen ? 'text-[14px]' : isSmallScreen ? 'text-[15px]' : 'text-lg';
    const storeFontSize = isUltraTinyScreen ? 'text-[10px]' : isTinyScreen ? 'text-[11px]' : isSmallScreen ? 'text-xs' : 'text-sm';
    const priceFontSize = isUltraTinyScreen ? 'text-base' : isTinyScreen ? 'text-lg' : isSmallScreen ? 'text-xl' : 'text-2xl';
    const infoPadding = isUltraTinyScreen ? 'px-1 pt-1.5 pb-1' : isTinyScreen ? 'px-1.5 pt-2 pb-1.5' : isSmallScreen ? 'px-2 pt-2.5 pb-2' : 'px-2 pt-3 pb-2';
    const imagePadding = isUltraTinyScreen ? 'p-0.5' : isTinyScreen ? 'p-1' : 'p-1.5';
    const btnOffset = isUltraTinyScreen ? '-bottom-1 -right-1' : isTinyScreen ? '-bottom-1.5 -right-1.5' : '-bottom-2 -right-2';
    const priceMarginTop = isUltraTinyScreen ? 'mt-1.5' : isTinyScreen ? 'mt-2' : isSmallScreen ? 'mt-2.5' : 'mt-3';

    // Show a discount when an original price is provided and it's higher than
    // the (already discounted) `price`.
    const hasDiscount = !!originalPrice && originalPrice > price && discount > 0;
    const strikeFontSize = isUltraTinyScreen ? 'text-[10px]' : isTinyScreen ? 'text-[11px]' : 'text-xs';

    return (
        <Pressable className="w-full mb-4 rounded-3xl active:opacity-90" onPress={onPress}>
            <GlassCard variant="light" className="rounded-xl">
                <View
                    ref={picture}
                    collapsable={false}
                    className={`relative w-full aspect-[175/129] ${imagePadding}`}
                >
                    <View className="w-full h-full" style={closed ? { opacity: 0.45 } : undefined}>
                        <ProductShapeImage source={imageUri ? { uri: imageUri } : image} />
                    </View>

                    {closed && (
                        <View pointerEvents="none" className="absolute inset-0 items-center justify-center">
                            <View
                                className="flex-row items-center rounded-lg bg-red-600 px-3 py-1.5"
                                style={{ transform: [{ rotate: '-8deg' }], shadowColor: '#7f1d1d', shadowOpacity: 0.3, shadowRadius: 6, shadowOffset: { width: 0, height: 3 }, elevation: 4 }}
                            >
                                <Text className="text-[12px] font-lufga-bold tracking-wider text-white">SHOP CLOSED</Text>
                            </View>
                        </View>
                    )}

                    <View className="absolute top-1 left-1 items-start gap-1">
                        {hasDiscount && (
                            <View className="rounded-full bg-red-500 px-2 py-0.5" style={closed ? { opacity: 0.6 } : undefined}>
                                <Text className="text-[10px] font-lufga-semibold text-white">
                                    {discountType === 'flat'
                                        ? `Rs ${discount} OFF`
                                        : `${discount}% OFF`}
                                </Text>
                            </View>
                        )}
                    </View>

                    <View className={`absolute ${btnOffset} ${notchSize} ${notchRadius} items-center justify-center`}>
                        <View className={`${btnSize} ${btnRadius} overflow-hidden`}>
                            {closed ? (
                                <Pressable
                                    accessibilityLabel="Shop is closed"
                                    className={`w-full h-full ${btnRadius} items-center justify-center bg-slate-200 active:opacity-80`}
                                    onPress={handleAddToCart}
                                >
                                    <Clock size={plusSize - 4} color="#64748b" />
                                </Pressable>
                            ) : (
                                <GradientPill className={`w-full h-full ${btnRadius}`}>
                                    <Pressable
                                        className="w-full h-full items-center justify-center active:opacity-80"
                                        onPress={handleAddToCart}
                                    >
                                        <Plus size={plusSize} color="#111827" />
                                    </Pressable>
                                </GradientPill>
                            )}
                        </View>
                    </View>
                </View>

                <View className={infoPadding}>
                    <Text className={`${nameFontSize} font-lufga text-app-dark`} numberOfLines={1}>
                        {name}
                    </Text>
                    <Text
                        className={`${storeFontSize} font-lufga font-light text-slate-400 mt-0.5`}
                        numberOfLines={1}
                    >
                        {store}
                    </Text>
                    {closed && (
                        <View className="mt-1 flex-row items-center self-start rounded-full bg-amber-50 px-2 py-0.5">
                            <Clock size={10} color="#B45309" />
                            <Text className="ml-1 text-[10px] font-lufga-semibold text-amber-700" numberOfLines={1}>
                                {closedLine(closed)}
                            </Text>
                        </View>
                    )}
                    {hasDiscount ? (
                        <View className={`items-end ${priceMarginTop}`}>
                            <Text
                                className={`${strikeFontSize} font-lufga text-slate-400 line-through`}
                                numberOfLines={1}
                            >
                                {originalPrice!.toLocaleString()}
                            </Text>
                            <Text className={`${priceFontSize} font-lufga font-semibold text-slate-800 text-right`}>
                                {price.toLocaleString()}
                            </Text>
                        </View>
                    ) : (
                        <Text className={`${priceFontSize} font-lufga font-semibold text-slate-800 text-right ${priceMarginTop}`}>
                            {price.toLocaleString()}
                        </Text>
                    )}
                </View>
            </GlassCard>

            {closed && (
                <ShopClosedModal
                    shops={showClosed ? [closed] : null}
                    when="checkout"
                    onClose={() => setShowClosed(false)}
                />
            )}

            {raw && (
                <QuickAddSheet
                    product={choosing ? raw : null}
                    store={store}
                    image={image}
                    imageUri={imageUri}
                    onClose={() => setChoosing(false)}
                    onAdded={() => {
                        // Let the popup slide away first, it covers the page.
                        setTimeout(fly, 300);
                        onAddToCart?.();
                    }}
                />
            )}
        </Pressable>
    );
}
