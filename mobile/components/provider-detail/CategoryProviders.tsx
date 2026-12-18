import {
    View,
    Text,
    ScrollView,
    Image,
    Pressable,
    ActivityIndicator,
    useWindowDimensions,
} from 'react-native';
import { ChevronRight, LayoutGrid } from 'lucide-react-native';
import { useProvidersByCategory } from '@/api/provider/useProviderDetail';
import { API_BASE_URL } from '@/api/client';

// Business logos may be a full URL (seeded/hosted) or a stored filename served
// from /uploads. Handle both — same as the provider detail page.
export function businessImageUri(biz: any): string | undefined {
    const path = biz?.image_url || biz?.image;
    if (!path) return undefined;
    if (/^https?:\/\//.test(path)) return path;
    if (path.startsWith('/')) return `${API_BASE_URL}${path}`;
    return `${API_BASE_URL}/uploads/${path}`;
}

type CategoryProvidersProps = {
    categoryId: string;
    onProviderPress?: (provider: { id: string; name: string }) => void;
    /** Opens the full list of shops; offered when there are more than SEE_ALL_FROM. */
    onSeeAll?: () => void;
};

/** "See all" is offered once a category has more shops than this. */
const SEE_ALL_FROM = 4;

/**
 * Providers that belong to a category, filtered on the backend via
 * GET /business?category_id=... . Rendered exactly like the home page's
 * provider strip: horizontal round avatars with the name underneath.
 */
export function CategoryProviders({ categoryId, onProviderPress, onSeeAll }: CategoryProvidersProps) {
    const { data: providers = [], isLoading } = useProvidersByCategory(categoryId);
    const { width } = useWindowDimensions();
    const isSmall = width < 380;
    const isTiny = width < 340;

    // Avatar diameter and per-item width scale down on small screens.
    const avatar = isTiny ? 52 : isSmall ? 58 : 64;
    const itemWidth = isTiny ? 60 : isSmall ? 66 : 72;
    const gap = isTiny ? 12 : isSmall ? 16 : 20;

    if (isLoading) {
        return <ActivityIndicator color="#eab308" className="py-4" />;
    }

    if (providers.length === 0) return null;

    // The strip shows the first few shops; "See all" opens the full list.
    const hasMore = !!onSeeAll && providers.length > SEE_ALL_FROM;
    const shown = hasMore ? providers.slice(0, SEE_ALL_FROM) : providers;

    return (
        <View className={`${isSmall ? 'px-3' : 'px-5'} mt-2 pb-3`}>
            <View className="mb-3 flex-row items-center justify-between">
                <Text className={`${isTiny ? 'text-sm' : 'text-base'} font-lufga-semibold text-slate-900`}>
                    Shops
                    <Text className="font-lufga text-slate-400">  {providers.length}</Text>
                </Text>
                {hasMore ? (
                    <Pressable onPress={onSeeAll} hitSlop={8} className="flex-row items-center active:opacity-60">
                        <Text className="text-sm font-lufga-semibold text-amber-700">See all</Text>
                        <ChevronRight size={16} color="#b77900" />
                    </Pressable>
                ) : null}
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View className="flex-row">
                    {shown.map((biz: any, index: number) => {
                        const logo = businessImageUri(biz);
                        return (
                            <Pressable
                                key={String(biz._id || biz.id)}
                                className="items-center"
                                style={{
                                    width: itemWidth,
                                    marginRight: index === shown.length - 1 && !hasMore ? 0 : gap,
                                }}
                                onPress={() =>
                                    onProviderPress?.({ id: String(biz._id || biz.id), name: biz.name })
                                }
                            >
                                <View
                                    className="bg-yellow-50 rounded-2xl items-center justify-center border border-yellow-200 overflow-hidden"
                                    style={{ width: avatar, height: avatar }}
                                >
                                    {logo ? (
                                        <Image
                                            source={{ uri: logo }}
                                            style={{ width: avatar, height: avatar }}
                                            resizeMode="cover"
                                        />
                                    ) : (
                                        <Text style={{ fontSize: isTiny ? 20 : 24 }}>🛒</Text>
                                    )}
                                </View>
                                <Text
                                    className={`${isTiny ? 'text-[10px]' : 'text-xs'} text-slate-700 mt-1 font-medium text-center`}
                                    numberOfLines={1}
                                >
                                    {biz.name}
                                </Text>
                            </Pressable>
                        );
                    })}
                    {hasMore ? (
                        <Pressable className="items-center" style={{ width: itemWidth }} onPress={onSeeAll}>
                            <View
                                className="items-center justify-center rounded-2xl border border-dashed border-amber-400 bg-amber-50"
                                style={{ width: avatar, height: avatar }}
                            >
                                <LayoutGrid size={isTiny ? 18 : 22} color="#b77900" />
                            </View>
                            <Text
                                className={`${isTiny ? 'text-[10px]' : 'text-xs'} mt-1 text-center font-lufga-semibold text-amber-700`}
                                numberOfLines={1}
                            >
                                See all
                            </Text>
                        </Pressable>
                    ) : null}
                </View>
            </ScrollView>
        </View>
    );
}
