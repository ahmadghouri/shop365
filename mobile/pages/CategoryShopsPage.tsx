import { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Image, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Bike, ChevronRight, Star, Store } from 'lucide-react-native';
import { AppBackground } from '@/components/AppBackground';
import { PageHeader } from '@/components/reusable/PageHeader';
import { GlassCard } from '@/components/reusable/GlassCard';
import { SearchBar } from '@/components/category/SearchBar';
import { businessImageUri } from '@/components/provider-detail/CategoryProviders';
import { useProvidersByCategory } from '@/api/provider/useProviderDetail';
import type { ProviderListItem } from '@/api/provider/providerDetail.service';

type CategoryShopsPageProps = {
    categoryId: string;
    /** Category name, shown in the header. */
    title: string;
    onBack: () => void;
    onProviderPress?: (provider: { id: string; name: string }) => void;
};

/** Every shop in a category, with a search box. Opened from "See all" on the category page. */
export function CategoryShopsPage({ categoryId, title, onBack, onProviderPress }: CategoryShopsPageProps) {
    const { data: providers = [], isLoading, isError, refetch } = useProvidersByCategory(categoryId);
    const [search, setSearch] = useState('');

    const shops = useMemo(() => {
        const q = search.trim().toLowerCase();
        if (!q) return providers;
        return providers.filter(
            (p) => p.name?.toLowerCase().includes(q) || p.type?.toLowerCase().includes(q),
        );
    }, [providers, search]);

    const renderShop = ({ item }: { item: ProviderListItem }) => {
        const logo = businessImageUri(item);
        const id = String(item._id || item.id);
        const rating = Number(item.reviews_avg_rating) || 0;
        const reviews = Number(item.reviews_count) || 0;
        const fee = Number(item.delivery_fee) || 0;
        return (
            <Pressable className="mb-3 active:opacity-80" onPress={() => onProviderPress?.({ id, name: item.name })}>
                <GlassCard variant="light" className="rounded-3xl">
                    <View className="flex-row items-center bg-white/60 p-3">
                        <View className="h-16 w-16 items-center justify-center overflow-hidden rounded-2xl border border-slate-100 bg-white">
                            {logo ? (
                                <Image source={{ uri: logo }} style={{ width: 56, height: 56 }} resizeMode="contain" />
                            ) : (
                                <Store size={26} color="#b77900" />
                            )}
                        </View>
                        <View className="ml-3 mr-2 flex-1 min-w-0">
                            <Text className="text-[15px] font-lufga-semibold text-slate-900" numberOfLines={1}>
                                {item.name}
                            </Text>
                            {item.type ? (
                                <Text className="mt-0.5 text-xs font-lufga text-slate-400" numberOfLines={1}>
                                    {item.type}
                                </Text>
                            ) : null}
                            <View className="mt-1.5 flex-row items-center">
                                <View className="flex-row items-center rounded-full bg-amber-50 px-2 py-0.5">
                                    <Star size={11} color="#EAB308" fill="#EAB308" />
                                    <Text className="ml-1 text-[11px] font-lufga-semibold text-amber-700">
                                        {reviews ? `${rating.toFixed(1)} (${reviews})` : 'New'}
                                    </Text>
                                </View>
                                <View className="ml-2 flex-row items-center rounded-full bg-slate-100 px-2 py-0.5">
                                    <Bike size={11} color="#64748b" />
                                    <Text
                                        className={`ml-1 text-[11px] font-lufga-semibold ${fee ? 'text-slate-600' : 'text-emerald-600'}`}
                                    >
                                        {fee ? `Rs ${fee}` : 'Free delivery'}
                                    </Text>
                                </View>
                            </View>
                        </View>
                        <View className="h-8 w-8 items-center justify-center rounded-full bg-amber-50">
                            <ChevronRight size={16} color="#b77900" />
                        </View>
                    </View>
                </GlassCard>
            </Pressable>
        );
    };

    return (
        <AppBackground>
            <SafeAreaView className="flex-1" edges={['top', 'left', 'right']}>
                <PageHeader
                    title="All shops"
                    subtitle={isLoading ? title : `${title} · ${providers.length} shop${providers.length === 1 ? '' : 's'}`}
                    onBack={onBack}
                    backIconColor="#1e293b"
                />
                <SearchBar value={search} onChangeText={setSearch} placeholder="Search shops" />

                {isLoading ? (
                    <ActivityIndicator size="large" color="#EAB308" style={{ marginTop: 48 }} />
                ) : isError ? (
                    <Text className="mt-12 px-5 text-center font-lufga text-red-600" onPress={() => refetch()}>
                        Failed to load shops. Tap to try again.
                    </Text>
                ) : (
                    <FlatList
                        data={shops}
                        keyExtractor={(item) => String(item._id || item.id)}
                        renderItem={renderShop}
                        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 32 }}
                        showsVerticalScrollIndicator={false}
                        keyboardShouldPersistTaps="handled"
                        ListEmptyComponent={
                            <View className="items-center py-12">
                                <Store size={36} color="#cbd5e1" />
                                <Text className="mt-3 text-center font-lufga text-slate-500">
                                    {search ? `No shops match "${search.trim()}".` : 'No shops in this category yet.'}
                                </Text>
                            </View>
                        }
                    />
                )}
            </SafeAreaView>
        </AppBackground>
    );
}
