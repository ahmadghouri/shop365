import { useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { Star } from 'lucide-react-native';
import { useProductReviews } from '@/api/reviews/useProductReviews';
import { ProviderReviews } from '@/components/provider-detail/ProviderReviews';

const FIRST = 3;

/** Average rating and customer reviews at the bottom of the product page. */
export function ProductReviews({ productId }: { productId: string }) {
    const { data, isLoading, isError, refetch } = useProductReviews(productId);
    const [showAll, setShowAll] = useState(false);

    const reviews = data?.data ?? [];
    const total = data?.total ?? 0;

    return (
        <View className="mt-8">
            <View className="mb-3 flex-row items-center justify-between px-5">
                <Text className="text-base font-lufga-semibold text-slate-900">Reviews</Text>
                {total > 0 && (
                    <View className="flex-row items-center rounded-full bg-amber-50 px-3 py-1">
                        <Star size={14} color="#EAB308" fill="#EAB308" />
                        <Text className="ml-1.5 text-sm font-lufga-bold text-slate-900">
                            {data?.average.toFixed(1)}
                        </Text>
                        <Text className="ml-1.5 text-xs font-lufga text-slate-500">
                            ({total} {total === 1 ? 'review' : 'reviews'})
                        </Text>
                    </View>
                )}
            </View>

            {isLoading ? (
                <ActivityIndicator className="py-6" color="#EAB308" />
            ) : isError && !data ? (
                <Pressable className="items-center py-6 active:opacity-70" onPress={() => refetch()}>
                    <Text className="text-sm font-lufga text-slate-500">
                        Could not load reviews. Tap to try again.
                    </Text>
                </Pressable>
            ) : (
                <ProviderReviews reviews={showAll ? reviews : reviews.slice(0, FIRST)} />
            )}

            {!showAll && reviews.length > FIRST && (
                <Pressable
                    className="mx-5 items-center rounded-full border border-[#FCD34D] bg-white/80 py-3 active:opacity-70"
                    onPress={() => setShowAll(true)}
                >
                    <Text className="text-sm font-lufga-semibold text-slate-900">Show more reviews</Text>
                </Pressable>
            )}
        </View>
    );
}
