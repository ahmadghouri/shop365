import { useState } from 'react';
import {
    ActivityIndicator,
    Pressable,
    RefreshControl,
    ScrollView,
    Text,
    View,
    useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ShoppingBag, Store } from 'lucide-react-native';
import { AppBackground } from '@/components/AppBackground';
import { AnimatedEmptyArt } from '@/components/reusable/AnimatedEmptyArt';
import { GradientPill } from '@/components/reusable/GradientPill';
import { PageHeader } from '@/components/reusable/PageHeader';
import { useOrders } from '@/api/orders/useOrderQueries';
import type { Order } from '@/api/orders/order.service';
import { OrderCard } from '@/components/orders/OrderCard';
import { OrderDetailModal } from '@/components/orders/OrderDetailModal';
import { OrderTrackingModal } from '@/components/orders/OrderTrackingModal';

type OrderHistoryPageProps = {
    onBack?: () => void;
    onTrackOrder?: (order: Order) => void;
};

export function OrderHistoryPage({ onBack, onTrackOrder }: OrderHistoryPageProps) {
    const { width } = useWindowDimensions();
    const isSmallScreen = width < 380;
    const isTinyScreen = width < 340;

    const contentPaddingX = isTinyScreen ? 'px-3' : isSmallScreen ? 'px-4' : 'px-5';

    const { data: orders = [], isLoading, isError, refetch } = useOrders();
    const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
    const [trackingOrder, setTrackingOrder] = useState<Order | null>(null);
    const [refreshing, setRefreshing] = useState(false);

    const handleRefresh = async () => {
        setRefreshing(true);
        await refetch();
        setRefreshing(false);
    };

    return (
        <AppBackground>
            <SafeAreaView className="flex-1" edges={['top', 'left', 'right']}>
                {/* Header */}
                <PageHeader title="Order History" onBack={onBack} backIconColor="#1e293b" />

                {/* Content */}
                {isLoading ? (
                    <View className="flex-1 items-center justify-center">
                        <ActivityIndicator size="large" color="#EAB308" />
                    </View>
                ) : isError ? (
                    <View className={`flex-1 items-center justify-center ${contentPaddingX}`}>
                        <Text className="text-slate-500 font-lufga text-center mb-4">
                            Could not load orders.
                        </Text>
                        <Pressable
                            onPress={() => refetch()}
                            className={`rounded-full bg-amber-50 ${isTinyScreen ? 'px-5 py-2.5' : 'px-6 py-3'}`}
                        >
                            <Text className="font-lufga-semibold text-amber-700">Retry</Text>
                        </Pressable>
                    </View>
                ) : orders.length === 0 ? (
                    <View className={`flex-1 items-center pt-16 ${contentPaddingX}`}>
                        <AnimatedEmptyArt Icon={ShoppingBag} />
                        <Text
                            className={`mt-7 text-center font-lufga-bold text-slate-950 ${isTinyScreen ? 'text-lg' : 'text-xl'}`}
                        >
                            No orders yet
                        </Text>
                        <Text className="mt-2 max-w-[280px] text-center text-sm leading-5 font-lufga text-slate-500">
                            Hungry or need groceries? Your orders and their live status will show up here.
                        </Text>
                        {onBack ? (
                            <GradientPill className="mt-7 h-12 rounded-full">
                                <Pressable
                                    onPress={onBack}
                                    className="flex-1 flex-row items-center justify-center px-7 active:opacity-80"
                                >
                                    <Store size={17} color="#171717" />
                                    <Text className="ml-2 text-sm font-lufga-bold text-slate-950">Start shopping</Text>
                                </Pressable>
                            </GradientPill>
                        ) : null}
                    </View>
                ) : (
                    <ScrollView
                        className={`flex-1 ${contentPaddingX}`}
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
                        {orders.map((order) => (
                            <OrderCard
                                key={order._id}
                                order={order}
                                onPress={() => setSelectedOrderId(order._id)}
                                onTrack={() =>
                                    onTrackOrder ? onTrackOrder(order) : setTrackingOrder(order)
                                }
                            />
                        ))}
                        <View className="h-28" />
                    </ScrollView>
                )}
            </SafeAreaView>

            {/* Detail modal */}
            {selectedOrderId && (
                <OrderDetailModal
                    orderId={selectedOrderId}
                    onClose={() => setSelectedOrderId(null)}
                />
            )}

            {/* Tracking modal */}
            {trackingOrder && (
                <OrderTrackingModal order={trackingOrder} onClose={() => setTrackingOrder(null)} />
            )}
        </AppBackground>
    );
}
