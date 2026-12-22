import { Image, Pressable, Text, View, useWindowDimensions } from 'react-native';
import { Star, BadgePercent, Zap } from 'lucide-react-native';
import { DarkCard } from './DarkCard';
import { AppColors } from '@/components/reusable/colors';

function isOpenNow(opening?: string, closing?: string): boolean | null {
    if (!opening || !closing) return null;
    const o = String(opening).split(':').map(Number);
    const c = String(closing).split(':').map(Number);
    if ([o[0], o[1], c[0], c[1]].some((n) => Number.isNaN(n))) return null;
    const openMin = o[0] * 60 + o[1];
    const closeMin = c[0] * 60 + c[1];
    const now = new Date();
    const nowMin = now.getHours() * 60 + now.getMinutes();
    return openMin <= closeMin
        ? nowMin >= openMin && nowMin < closeMin
        : nowMin >= openMin || nowMin < closeMin;
}

type ProviderBannerProps = {
    name: string;
    type?: string;
    productTypes?: string[];
    imageUri?: string;
    rating: number;
    reviewsCount: number;
    discount?: number;
    openingTime?: string;
    closingTime?: string;
    /** Closed by the shop right now, whatever the hours say. */
    closedNow?: boolean;
    deliveryTime?: string;
    onReviewsPress?: () => void;
};

export function ProviderBanner({
    name,
    type,
    productTypes = [],
    imageUri,
    rating,
    reviewsCount,
    discount = 0,
    openingTime,
    closingTime,
    closedNow = false,
    deliveryTime,
    onReviewsPress,
}: ProviderBannerProps) {
    const { width } = useWindowDimensions();
    const isSmall = width < 380;
    const avatarSize = isSmall ? 64 : 76;

    const openStatus = isOpenNow(openingTime, closingTime);
    const isOpen = !closedNow && (openStatus === null ? true : openStatus);
    const etaRaw = String(deliveryTime ?? '').trim();
    const etaLabel = etaRaw && !/\bmin(s)?\b/i.test(etaRaw) ? `${etaRaw} min` : etaRaw;

    // Big shops have dozens of product types — show a few, count the rest.
    const MAX_TYPES = 3;
    const shownTypes = productTypes.slice(0, MAX_TYPES);
    const moreTypes = productTypes.length - shownTypes.length;

    return (
        <DarkCard className="mx-5 rounded-3xl">
            <View className={`flex-row items-center ${isSmall ? 'p-3' : 'p-4'}`}>
                <View
                    className={`overflow-hidden rounded-2xl items-center justify-center ${imageUri ? 'bg-white' : 'bg-[#2a2a2a]'}`}
                    style={{ width: avatarSize, height: avatarSize }}
                >
                    {imageUri ? (
                        // contain: wide logos (e.g. "SHOP365 MART") show whole instead of cropped
                        <Image
                            source={{ uri: imageUri }}
                            style={{ width: avatarSize - 8, height: avatarSize - 8 }}
                            resizeMode="contain"
                        />
                    ) : (
                        <Text className="text-2xl font-lufga-bold text-amber-300">
                            {name?.[0]?.toUpperCase() || 'S'}
                        </Text>
                    )}
                </View>

                <View className="flex-1 ml-3 min-w-0">
                    <Text
                        className={`font-lufga-bold text-white ${isSmall ? 'text-lg' : 'text-xl'}`}
                        numberOfLines={1}
                    >
                        {name}
                    </Text>
                    {productTypes.length > 0 ? (
                        <View className="flex-row flex-wrap items-center gap-x-1.5 gap-y-1 mt-1">
                            {shownTypes.map((pt, idx) => (
                                <View key={pt} className="flex-row items-center">
                                    <View className="rounded-full bg-white/10 px-2 py-0.5">
                                        <Text
                                            className="text-[11px] font-lufga-semibold text-amber-200 capitalize"
                                            numberOfLines={1}
                                        >
                                            {pt}
                                        </Text>
                                    </View>
                                    {idx < shownTypes.length - 1 && (
                                        <Text className="mx-0.5 text-[10px] text-white/30">•</Text>
                                    )}
                                </View>
                            ))}
                            {moreTypes > 0 && (
                                <View className="rounded-full bg-white/5 px-2 py-0.5">
                                    <Text className="text-[11px] font-lufga-semibold text-white/60">
                                        +{moreTypes} more
                                    </Text>
                                </View>
                            )}
                        </View>
                    ) : type ? (
                        <Text
                            className="text-xs font-lufga text-white/50 mt-0.5 capitalize"
                            numberOfLines={1}
                        >
                            {type}
                        </Text>
                    ) : null}

                    <View className="flex-row items-center flex-wrap gap-2 mt-2">
                        <Pressable
                            onPress={onReviewsPress}
                            disabled={!onReviewsPress}
                            className="flex-row items-center rounded-full bg-white/10 px-2 py-1 active:opacity-70"
                        >
                            <Star size={13} color={AppColors.yellow} fill={AppColors.yellow} />
                            <Text className="ml-1 text-xs font-lufga-semibold text-white">
                                {rating > 0 ? rating.toFixed(1) : 'New'}
                            </Text>
                            <Text className="ml-1 text-[11px] font-lufga text-white/50">
                                ({reviewsCount})
                            </Text>
                        </Pressable>
                        {etaLabel ? (
                            <View className="flex-row items-center rounded-full bg-white/10 px-2 py-1">
                                <Zap size={12} color="#FCD34D" fill="#FCD34D" />
                                <Text
                                    className="ml-1 text-xs font-lufga-semibold text-white"
                                    numberOfLines={1}
                                >
                                    {etaLabel}
                                </Text>
                            </View>
                        ) : null}
                        <View
                            className="flex-row items-center rounded-full px-3 py-1.5"
                            style={{
                                backgroundColor: isOpen ? '#10b981' : '#dc2626',
                                minWidth: 70,
                                justifyContent: 'center',
                            }}
                        >
                            <View
                                className="h-2 w-2 rounded-full mr-1.5"
                                style={{
                                    backgroundColor: isOpen ? '#d1fae5' : '#fecaca',
                                }}
                            />
                            <Text
                                className="text-[11px] font-lufga-bold"
                                style={{ color: '#ffffff' }}
                                numberOfLines={1}
                            >
                                {isOpen ? 'Open' : 'Closed'}
                            </Text>
                        </View>
                        {discount > 0 && (
                            <View className="flex-row items-center rounded-full bg-emerald-500/15 px-2 py-1">
                                <BadgePercent size={13} color="#6ee7b7" />
                                <Text className="ml-1 text-xs font-lufga-semibold text-emerald-300">
                                    {discount}% OFF
                                </Text>
                            </View>
                        )}
                    </View>
                </View>
            </View>
        </DarkCard>
    );
}
