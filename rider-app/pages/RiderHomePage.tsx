import { useEffect, useMemo, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    Image,
    Linking,
    Pressable,
    RefreshControl,
    ScrollView,
    Text,
    View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
    Bell,
    BellOff,
    Bike,
    Car,
    ChevronRight,
    Clock,
    MapPinOff,
    Navigation,
    Package,
    Phone,
    Power,
    ShoppingBag,
    Store,
    Wallet,
} from 'lucide-react-native';
import { AppBackground } from '@/components/AppBackground';
import { GlassCard } from '@/components/reusable/GlassCard';
import { GradientPill } from '@/components/reusable/GradientPill';
import { SwipeButton } from '@/components/reusable/SwipeButton';
import { BOTTOM_NAV_SPACE, BottomNav, type TabKey } from '@/components/reusable/BottomNav';
import { StatusBadge } from '@/components/reusable/StatusBadge';
import { useAuthStore } from '@/lib/authStore';
import { DeliveryMapPage } from '@/pages/DeliveryMapPage';
import { RiderOrdersPage } from '@/pages/RiderOrdersPage';
import { RiderWalletPage } from '@/pages/RiderWalletPage';
import { RiderProfilePage } from '@/pages/RiderProfilePage';
import { useLiveLocation } from '@/lib/useLiveLocation';
import { CancelDeliveryModal } from '@/components/CancelDeliveryModal';
import {
    BEFORE_PICKUP,
    setRiderOnline,
    useCancelDelivery,
    useRiderOrders,
    useUpdateRiderOrderStatus,
    type RiderOrder,
    type RiderOrderStatus,
    earningOf,
} from '@/lib/riderOrders';
import { useRiderRealtime } from '@/lib/useRiderRealtime';
import { loadAlertSound, prepareAlerts, registerPushToken, setAlertSound } from '@/lib/alerts';
import { startDeliveryTracking, stopDeliveryTracking, type TrackingMode } from '@/lib/deliveryTracking';

const SKIPPED_KEY = 'rider_skipped_orders';

/** Brand navy used across the rider app (same as the app icon). */
const NAVY_GRADIENT: [string, string] = ['#1F2B3D', '#2E3F5A'];

/**
 * The rider's next step on one of their own orders:
 * accepted → Arrived at shop → Picked up → Start delivery → Delivered
 */
export function nextAction(order: RiderOrder): { label: string; status: RiderOrderStatus } | undefined {
    if (BEFORE_PICKUP.includes(order.status)) {
        return order.rider_stage === 'at_shop'
            ? { label: 'Picked Up', status: 'picked_up' }
            : { label: 'Arrived at Shop', status: 'arrived_at_shop' };
    }
    if (order.status === 'picked_up') return { label: 'Start Delivery', status: 'out_for_delivery' };
    if (order.status === 'out_for_delivery') return { label: 'Mark Delivered', status: 'delivered' };
    return undefined;
}

/** Heading to / waiting at the shop (not collected yet). */
const beforePickup = (o: RiderOrder) => BEFORE_PICKUP.includes(o.status);

/** Open Google Maps directions to a place (coordinates, else the address text). */
function navigateTo(place?: { latitude: number | null; longitude: number | null; address?: string } | null) {
    const dest =
        place && typeof place.latitude === 'number' && typeof place.longitude === 'number'
            ? `${place.latitude},${place.longitude}`
            : encodeURIComponent(place?.address || '');
    if (!dest) return;
    Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${dest}&travelmode=two-wheeler`);
}

function money(n: number) {
    return `Rs ${Number(n || 0).toLocaleString()}`;
}

function greeting() {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 17) return 'Good afternoon';
    return 'Good evening';
}

function timeAgo(iso?: string) {
    if (!iso) return '';
    const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins} min ago`;
    const hrs = Math.round(mins / 60);
    if (hrs < 24) return `${hrs} hr ago`;
    return `${Math.round(hrs / 24)} d ago`;
}

function itemSummary(order: RiderOrder) {
    const count = order.items.reduce((n, i) => n + (i.quantity || 0), 0);
    const first = order.items[0]?.product_id?.title;
    if (!first) return `${count} item${count === 1 ? '' : 's'}`;
    return order.items.length > 1 ? `${first} +${order.items.length - 1} more` : `${count} × ${first}`;
}

export function RiderHomePage() {
    const rider = useAuthStore((s) => s.rider);
    const token = useAuthStore((s) => s.token);
    const updateRider = useAuthStore((s) => s.updateRider);
    // On duty is saved on the server (offline riders get no new orders).
    const online = rider?.is_online !== false;
    const [togglingOnline, setTogglingOnline] = useState(false);
    // Order whose in-app delivery map is open (null = home screen).
    const [mapOrderId, setMapOrderId] = useState<string | null>(null);
    // Order the rider is dropping (cancel-delivery sheet open).
    const [cancelOrder, setCancelOrder] = useState<RiderOrder | null>(null);
    const cancelDelivery = useCancelDelivery();
    const [tab, setTab] = useState<TabKey>('home');
    // Requests this rider chose to skip (kept on this phone across restarts).
    const [skipped, setSkipped] = useState<string[]>([]);
    const [soundOn, setSoundOn] = useState(true);
    const [trackingMode, setTrackingMode] = useState<TrackingMode | null>(null);

    const { data: orders = [], isLoading, isError, refetch, isRefetching } = useRiderOrders();
    const updateStatus = useUpdateRiderOrderStatus();

    // Live updates + new-order alerts.
    useRiderRealtime(token);
    useEffect(() => {
        loadAlertSound().then(setSoundOn);
        prepareAlerts().then((granted) => {
            if (granted) registerPushToken();
        });
        AsyncStorage.getItem(SKIPPED_KEY).then((raw) => {
            if (raw) setSkipped(JSON.parse(raw));
        });
    }, []);

    const toggleSound = () => {
        const next = !soundOn;
        setSoundOn(next);
        setAlertSound(next);
    };

    const toggleOnline = async () => {
        const next = !online;
        setTogglingOnline(true);
        try {
            await setRiderOnline(next);
            await updateRider({ is_online: next });
            refetch();
        } catch (err: any) {
            Alert.alert('Could not change status', err?.response?.data?.message || 'Please try again.');
        } finally {
            setTogglingOnline(false);
        }
    };

    // Open requests (pool) vs this rider's own orders.
    const incoming = useMemo(
        () => orders.filter((o) => !o.mine && beforePickup(o) && !skipped.includes(o._id)),
        [orders, skipped]
    );
    const ongoing = useMemo(() => orders.filter((o) => o.mine), [orders]);
    const cashToCollect = useMemo(
        () => ongoing.reduce((sum, o) => sum + (o.total_price || 0), 0),
        [ongoing]
    );

    // Forget skips for orders that are gone, so the saved list stays small.
    useEffect(() => {
        if (isLoading || !skipped.length) return;
        const kept = skipped.filter((id) => orders.some((o) => o._id === id));
        if (kept.length !== skipped.length) {
            setSkipped(kept);
            AsyncStorage.setItem(SKIPPED_KEY, JSON.stringify(kept));
        }
    }, [orders, isLoading, skipped]);

    const skip = (order: RiderOrder) => {
        const next = [...skipped, order._id];
        setSkipped(next);
        AsyncStorage.setItem(SKIPPED_KEY, JSON.stringify(next));
    };

    const setStatus = (order: RiderOrder, status: RiderOrderStatus, onSuccess?: () => void) => {
        updateStatus.mutate(
            { orderId: order._id, status },
            {
                onSuccess: () => onSuccess?.(),
                onError: (err: any) =>
                    Alert.alert(
                        'Could not update',
                        err?.response?.data?.message || 'Please try again.'
                    ),
            }
        );
    };

    // Accept a request: the rider heads to the shop (the order isn't picked up
    // yet). The backend refuses if they already have one or someone was faster.
    const accept = (order: RiderOrder) => {
        updateStatus.mutate(
            { orderId: order._id, status: 'accepted' },
            {
                onError: (err: any) => {
                    Alert.alert(
                        'Could not accept',
                        err?.response?.data?.message || 'Please try again.'
                    );
                    refetch();
                },
            }
        );
    };

    const advance = (order: RiderOrder) => {
        const action = nextAction(order);
        if (!action) return;
        if (action.status === 'delivered') {
            // The swipe itself is the confirmation — no extra popup.
            setStatus(order, 'delivered', () => setMapOrderId(null));
        } else if (action.status === 'out_for_delivery') {
            // Start Delivery → open the in-app delivery map.
            setStatus(order, action.status, () => setMapOrderId(order._id));
        } else {
            setStatus(order, action.status);
        }
    };

    const mapOrder = mapOrderId ? orders.find((o) => o._id === mapOrderId) : undefined;

    // From the moment an order is accepted, share the rider's GPS — in the
    // background too (screen off), so the customer's tracking keeps moving.
    const hasOrder = ongoing.length > 0;
    useEffect(() => {
        if (!hasOrder) {
            stopDeliveryTracking();
            setTrackingMode(null);
            return;
        }
        startDeliveryTracking()
            .then(setTrackingMode)
            .catch(() => setTrackingMode('foreground'));
    }, [hasOrder]);
    // Fallback when only "while using the app" was allowed: track while open.
    // (The map page runs its own tracker, so this one pauses while it shows.)
    useLiveLocation(hasOrder && trackingMode === 'foreground' && !mapOrder);

    const submitCancel = (reason: string) => {
        if (!cancelOrder) return;
        cancelDelivery.mutate(
            { orderId: cancelOrder._id, reason },
            {
                onSuccess: (res: any) => {
                    setCancelOrder(null);
                    setMapOrderId(null);
                    Alert.alert(
                        'Delivery cancelled',
                        res?.message || 'The restaurant has been notified and will arrange the order.'
                    );
                },
            }
        );
    };

    const cancelSheet = (
        <CancelDeliveryModal
            visible={!!cancelOrder}
            orderLabel={cancelOrder ? `#${cancelOrder._id.slice(-6).toUpperCase()}` : ''}
            busy={cancelDelivery.isPending}
            error={
                cancelDelivery.isError
                    ? (cancelDelivery.error as any)?.response?.data?.message || 'Could not cancel. Try again.'
                    : undefined
            }
            onClose={() => {
                setCancelOrder(null);
                cancelDelivery.reset();
            }}
            onSubmit={submitCancel}
        />
    );

    const VehicleIcon = rider?.vehicle_type === 'car' ? Car : Bike;

    if (mapOrder) {
        return (
            <>
                <DeliveryMapPage
                    order={mapOrder}
                    busy={updateStatus.isPending}
                    action={nextAction(mapOrder)}
                    // Background tracking already reports; the map only shows the position.
                    reportLocation={trackingMode !== 'background'}
                    onBack={() => setMapOrderId(null)}
                    onAction={() => advance(mapOrder)}
                    onCancelDelivery={() => setCancelOrder(mapOrder)}
                />
                {cancelSheet}
            </>
        );
    }

    return (
        <AppBackground>
            <SafeAreaView className="flex-1" edges={['top', 'left', 'right']}>
                {tab === 'home' ? (
                    <ScrollView
                        className="flex-1"
                        showsVerticalScrollIndicator={false}
                        contentContainerStyle={{ paddingBottom: BOTTOM_NAV_SPACE }}
                        refreshControl={
                            <RefreshControl
                                refreshing={isRefetching}
                                onRefresh={() => {
                                    refetch();
                                }}
                                tintColor="#EAB308"
                                colors={['#EAB308']}
                            />
                        }
                    >
                        {/* Header */}
                        <View className="flex-row items-center px-5 pt-3">
                            <View>
                                <View className="h-14 w-14 items-center justify-center overflow-hidden rounded-full border-[2.5px] border-[#EAB308] bg-[#1F2B3D]">
                                    {rider?.image ? (
                                        <Image source={{ uri: rider.image }} className="h-full w-full" resizeMode="cover" />
                                    ) : (
                                        <Text className="text-xl font-bold text-[#FCD34D]">
                                            {(rider?.name?.[0] ?? 'R').toUpperCase()}
                                        </Text>
                                    )}
                                </View>
                                <View
                                    className={`absolute bottom-0 right-0 h-4 w-4 rounded-full border-2 border-white ${online ? 'bg-emerald-500' : 'bg-slate-400'}`}
                                />
                            </View>
                            <View className="ml-3 flex-1 min-w-0">
                                <Text className="text-sm text-slate-500">{greeting()} 👋</Text>
                                <Text className="text-xl font-bold text-slate-950" numberOfLines={1}>
                                    {rider?.name || 'Rider'}
                                </Text>
                            </View>
                            {/* New-order alert sound on / off */}
                            <Pressable
                                onPress={toggleSound}
                                accessibilityLabel={soundOn ? 'Mute new-order sound' : 'Turn on new-order sound'}
                                className={`h-12 w-12 items-center justify-center rounded-2xl border-[1.5px] border-white active:opacity-70 ${soundOn ? 'bg-white/80' : 'bg-white/50'}`}
                            >
                                {soundOn ? <Bell size={20} color="#1F2B3D" /> : <BellOff size={20} color="#94a3b8" />}
                            </Pressable>
                        </View>

                        {/* Online status hero */}
                        <View className="mx-5 mt-5">
                            <GradientPill className="rounded-[28px]" colors={NAVY_GRADIENT}>
                                <View className="absolute -right-10 -top-12 h-40 w-40 rounded-full bg-amber-400/20" />
                                <View className="absolute -bottom-16 -left-10 h-36 w-36 rounded-full bg-amber-400/10" />
                                <View className="p-5">
                                    <View className="flex-row items-center">
                                        <View className="flex-1 pr-3">
                                            <View
                                                className={`flex-row items-center self-start rounded-full px-2.5 py-1 ${online ? 'bg-emerald-400/20' : 'bg-white/10'}`}
                                            >
                                                <View
                                                    className={`h-2 w-2 rounded-full ${online ? 'bg-emerald-400' : 'bg-slate-400'}`}
                                                />
                                                <Text
                                                    className={`ml-1.5 text-[11px] font-bold uppercase tracking-wider ${online ? 'text-emerald-300' : 'text-slate-300'}`}
                                                >
                                                    {online ? 'Online' : 'Offline'}
                                                </Text>
                                            </View>
                                            <Text className="mt-2 text-2xl font-bold text-white">
                                                {online ? 'You\u2019re on duty' : 'You\u2019re off duty'}
                                            </Text>
                                            <Text className="mt-0.5 text-sm text-slate-300">
                                                {online ? 'Receiving delivery requests' : 'Go online to start receiving orders'}
                                            </Text>
                                        </View>
                                        {online ? (
                                            <Pressable
                                                onPress={toggleOnline}
                                                disabled={togglingOnline}
                                                accessibilityLabel="Go offline"
                                                className="items-center active:opacity-80"
                                            >
                                                <View className="h-16 w-16 items-center justify-center rounded-full bg-[#EAB308]">
                                                    {togglingOnline ? (
                                                        <ActivityIndicator color="#1F2B3D" />
                                                    ) : (
                                                        <Power size={26} color="#1F2B3D" />
                                                    )}
                                                </View>
                                                <Text className="mt-1 text-[10px] font-semibold text-slate-300">Go offline</Text>
                                            </Pressable>
                                        ) : null}
                                    </View>

                                    <View className="mt-4 flex-row items-center self-start rounded-full bg-white/10 px-3 py-1.5">
                                        <VehicleIcon size={14} color="#FCD34D" />
                                        <Text className="ml-1.5 text-xs font-semibold text-slate-100">
                                            {rider?.vehicle_type === 'car' ? 'Car' : 'Bike'}
                                            {rider?.vehicle_no ? ` · ${rider.vehicle_no}` : ''}
                                        </Text>
                                    </View>

                                    {!online ? (
                                        <Pressable className="mt-4 active:opacity-80" onPress={toggleOnline} disabled={togglingOnline}>
                                            <GradientPill className="rounded-full" style={{ height: 52 }}>
                                                <View className="flex-1 flex-row items-center justify-center">
                                                    {togglingOnline ? (
                                                        <ActivityIndicator color="#171717" />
                                                    ) : (
                                                        <>
                                                            <Power size={18} color="#171717" />
                                                            <Text className="ml-2 text-base font-bold text-slate-950">Go Online</Text>
                                                        </>
                                                    )}
                                                </View>
                                            </GradientPill>
                                        </Pressable>
                                    ) : null}
                                </View>
                            </GradientPill>
                        </View>

                        {/* Location isn't fully shared during a delivery → say how to fix it */}
                        {hasOrder && (trackingMode === 'denied' || trackingMode === 'foreground') ? (
                            <Pressable onPress={() => Linking.openSettings()} className="mx-5 mt-4 active:opacity-80">
                                <View className="flex-row items-center rounded-[22px] border border-red-200 bg-red-50 p-4">
                                    <View className="h-10 w-10 items-center justify-center rounded-full bg-red-100">
                                        <MapPinOff size={18} color="#dc2626" />
                                    </View>
                                    <View className="ml-3 flex-1">
                                        <Text className="text-sm font-bold text-red-700">
                                            {trackingMode === 'denied'
                                                ? 'Location is off'
                                                : 'Location stops when the screen is off'}
                                        </Text>
                                        <Text className="text-xs text-red-600">
                                            {trackingMode === 'denied'
                                                ? 'The customer can’t see you. Tap to allow location.'
                                                : 'Tap and choose “Allow all the time” so the customer can track you.'}
                                        </Text>
                                    </View>
                                    <ChevronRight size={18} color="#dc2626" />
                                </View>
                            </Pressable>
                        ) : null}

                        {/* Stats */}
                        <GlassCard className="mx-5 mt-4 flex-row rounded-[24px] px-1 py-4">
                            <StatTile
                                icon={<ShoppingBag size={17} color="#FCD34D" />}
                                value={`${online ? incoming.length : 0}`}
                                label="New requests"
                            />
                            <View className="my-1 w-px bg-slate-200/80" />
                            <StatTile
                                icon={<Package size={17} color="#FCD34D" />}
                                value={`${ongoing.length}`}
                                label="On the way"
                            />
                            <View className="my-1 w-px bg-slate-200/80" />
                            <StatTile
                                icon={<Wallet size={17} color="#FCD34D" />}
                                value={money(cashToCollect)}
                                label="To collect"
                            />
                        </GlassCard>

                        {isLoading ? (
                            <View className="items-center py-16">
                                <ActivityIndicator size="large" color="#EAB308" />
                            </View>
                        ) : isError ? (
                            <View className="mx-5 mt-6">
                                <GlassCard className="items-center py-8">
                                    <Text className="text-slate-500">Could not load deliveries.</Text>
                                    <Pressable onPress={() => refetch()} className="mt-3 active:opacity-80">
                                        <GradientPill className="rounded-full">
                                            <Text className="px-6 py-2.5 font-semibold text-slate-950">
                                                Retry
                                            </Text>
                                        </GradientPill>
                                    </Pressable>
                                </GlassCard>
                            </View>
                        ) : (
                            <>
                                {/* Ongoing deliveries — always shown, even when offline */}
                                {ongoing.length > 0 ? (
                                    <>
                                        <SectionTitle title="Ongoing deliveries" count={ongoing.length} />
                                        {ongoing.map((order) => (
                                            <OngoingCard
                                                key={order._id}
                                                order={order}
                                                busy={updateStatus.isPending}
                                                onAdvance={() => advance(order)}
                                                onOpenMap={() => setMapOrderId(order._id)}
                                                onCancel={() => setCancelOrder(order)}
                                            />
                                        ))}
                                    </>
                                ) : null}

                                {/* New requests — only when the rider is free (one order at a time) */}
                                {online && ongoing.length > 0 ? (
                                    <GlassCard className="mx-5 mt-4 flex-row items-center rounded-[24px]">
                                        <View className="h-10 w-10 items-center justify-center rounded-full bg-amber-50">
                                            <Clock size={18} color="#b77900" />
                                        </View>
                                        <Text className="ml-3 flex-1 text-sm text-slate-600">
                                            Finish your current delivery to receive new requests.
                                        </Text>
                                    </GlassCard>
                                ) : online ? (
                                    incoming.length > 0 ? (
                                        <>
                                            <SectionTitle title="New requests" count={incoming.length} />
                                            {incoming.map((order) => (
                                                <RequestCard
                                                    key={order._id}
                                                    order={order}
                                                    busy={updateStatus.isPending}
                                                    onAccept={() => accept(order)}
                                                    onSkip={() => skip(order)}
                                                />
                                            ))}
                                        </>
                                    ) : ongoing.length === 0 ? (
                                        <EmptyState
                                            title="Waiting for new orders"
                                            subtitle="Stay online — new requests appear here. Pull down to refresh."
                                        />
                                    ) : null
                                ) : ongoing.length === 0 ? (
                                    <EmptyState
                                        title="You're offline"
                                        subtitle="Go online to see new delivery requests."
                                        offline
                                    />
                                ) : null}
                            </>
                        )}
                    </ScrollView>
                ) : tab === 'orders' ? (
                    <RiderOrdersPage
                        activeOrders={ongoing}
                        loadingActive={isLoading}
                        onRefreshActive={() => {
                            refetch();
                        }}
                        renderActiveCard={(order) => (
                            <OngoingCard
                                order={order}
                                busy={updateStatus.isPending}
                                onAdvance={() => advance(order)}
                                onOpenMap={() => setMapOrderId(order._id)}
                                onCancel={() => setCancelOrder(order)}
                            />
                        )}
                    />
                ) : tab === 'wallet' ? (
                    <RiderWalletPage />
                ) : (
                    <RiderProfilePage />
                )}

                {cancelSheet}

                <BottomNav
                    active={tab}
                    onChange={setTab}
                />
            </SafeAreaView>
        </AppBackground>
    );
}

/* ---------- Pieces ---------- */

function StatTile({ icon, value, label }: { icon: React.ReactNode; value: string; label: string }) {
    return (
        <View className="flex-1 items-center px-2">
            <GradientPill className="h-9 w-9 rounded-xl" colors={NAVY_GRADIENT}>
                <View className="flex-1 items-center justify-center">{icon}</View>
            </GradientPill>
            <Text className="mt-2 text-lg font-bold text-slate-950" numberOfLines={1} adjustsFontSizeToFit>
                {value}
            </Text>
            <Text className="text-[11px] text-slate-500" numberOfLines={1}>
                {label}
            </Text>
        </View>
    );
}

function SectionTitle({ title, count }: { title: string; count?: number }) {
    return (
        <View className="mx-5 mb-3 mt-7 flex-row items-center">
            <View className="mr-2 h-5 w-1.5 rounded-full bg-[#EAB308]" />
            <Text className="text-lg font-bold text-slate-950">{title}</Text>
            {count ? (
                <View className="ml-2 h-6 min-w-6 items-center justify-center rounded-full bg-[#1F2B3D] px-2">
                    <Text className="text-xs font-bold text-[#FCD34D]">{count}</Text>
                </View>
            ) : null}
        </View>
    );
}

/** Where the rider is in a delivery: To shop → At shop → Picked up → On the way. */
const STEPS = ['To shop', 'At shop', 'Picked up', 'On the way'];
function stepIndex(order: RiderOrder) {
    if (order.status === 'out_for_delivery') return 3;
    if (order.status === 'picked_up') return 2;
    return order.rider_stage === 'at_shop' ? 1 : 0;
}

function ProgressSteps({ order }: { order: RiderOrder }) {
    const current = stepIndex(order);
    return (
        <View className="mt-4 flex-row items-start">
            {STEPS.map((step, i) => {
                const done = i < current;
                const active = i === current;
                return (
                    <View key={step} className="flex-1 items-center">
                        <View className="w-full flex-row items-center">
                            <View className={`h-0.5 flex-1 ${i === 0 ? 'opacity-0' : i <= current ? 'bg-[#EAB308]' : 'bg-slate-200'}`} />
                            <View
                                className={`h-6 w-6 items-center justify-center rounded-full ${
                                    active ? 'bg-[#1F2B3D]' : done ? 'bg-[#EAB308]' : 'bg-slate-200'
                                }`}
                            >
                                {done ? (
                                    <Text className="text-[11px] font-bold text-[#1F2B3D]">✓</Text>
                                ) : (
                                    <View className={`h-2 w-2 rounded-full ${active ? 'bg-[#FCD34D]' : 'bg-white'}`} />
                                )}
                            </View>
                            <View
                                className={`h-0.5 flex-1 ${i === STEPS.length - 1 ? 'opacity-0' : i < current ? 'bg-[#EAB308]' : 'bg-slate-200'}`}
                            />
                        </View>
                        <Text
                            className={`mt-1 text-[10px] ${active ? 'font-bold text-slate-900' : done ? 'text-slate-600' : 'text-slate-400'}`}
                            numberOfLines={1}
                        >
                            {step}
                        </Text>
                    </View>
                );
            })}
        </View>
    );
}

/** Pickup → drop-off route block used on both cards. */
function RouteBlock({ order }: { order: RiderOrder }) {
    return (
        <View className="mt-4">
            <View className="flex-row">
                <View className="items-center" style={{ width: 20 }}>
                    <View className="mt-1 h-3 w-3 rounded-full border-2 border-[#EAB308] bg-white" />
                    <View className="my-1 w-0.5 flex-1 bg-amber-200" />
                </View>
                <View className="ml-2 flex-1 pb-3">
                    <Text className="text-[11px] uppercase tracking-wider text-slate-400">Pickup</Text>
                    <Text className="text-sm font-semibold text-slate-900" numberOfLines={1}>
                        {order.pickup?.name || 'Shop'}
                    </Text>
                    <Text className="text-xs text-slate-500" numberOfLines={1}>
                        {itemSummary(order)}
                    </Text>
                </View>
            </View>
            <View className="flex-row">
                <View className="items-center" style={{ width: 20 }}>
                    <View className="mt-1 h-3 w-3 rounded-full bg-slate-950" />
                </View>
                <View className="ml-2 flex-1">
                    <Text className="text-[11px] uppercase tracking-wider text-slate-400">Drop-off</Text>
                    <Text className="text-sm font-semibold text-slate-900" numberOfLines={1}>
                        {order.user?.name || 'Customer'}
                    </Text>
                    {order.user?.address ? (
                        <Text className="text-xs text-slate-500" numberOfLines={2}>
                            {order.user.address}
                        </Text>
                    ) : null}
                </View>
            </View>
        </View>
    );
}

function RequestCard({
    order,
    busy,
    onAccept,
    onSkip,
}: {
    order: RiderOrder;
    busy: boolean;
    onAccept: () => void;
    onSkip: () => void;
}) {
    const earn = earningOf(order);
    return (
        <GlassCard className="mx-5 mb-3 rounded-[28px] p-5">
            <View className="flex-row items-start">
                <GradientPill className="h-12 w-12 rounded-2xl" colors={NAVY_GRADIENT}>
                    <View className="flex-1 items-center justify-center">
                        <ShoppingBag size={22} color="#FCD34D" />
                    </View>
                </GradientPill>
                <View className="ml-3 flex-1 min-w-0">
                    <Text className="text-base font-bold text-slate-950" numberOfLines={1}>
                        Order #{order._id.slice(-6).toUpperCase()}
                    </Text>
                    <View className="mt-0.5 flex-row items-center">
                        <Clock size={12} color="#94a3b8" />
                        <Text className="ml-1 text-xs text-slate-400">{timeAgo(order.createdAt)}</Text>
                    </View>
                </View>
                <View className={`items-end rounded-2xl px-3 py-1.5 ${earn ? 'bg-emerald-50' : 'bg-slate-100'}`}>
                    <Text className={`text-[10px] font-semibold ${earn ? 'text-emerald-700' : 'text-slate-500'}`}>
                        {earn ? 'You earn' : 'Order total'}
                    </Text>
                    <Text className={`text-lg font-bold ${earn ? 'text-emerald-700' : 'text-slate-950'}`}>
                        {money(earn || order.total_price)}
                    </Text>
                </View>
            </View>

            <RouteBlock order={order} />

            <View className="mt-5 flex-row gap-3">
                <Pressable
                    className="h-12 flex-1 items-center justify-center rounded-full border-[1.5px] border-white bg-white/70 active:opacity-70"
                    disabled={busy}
                    onPress={onSkip}
                >
                    <Text className="text-sm font-bold text-slate-700">Skip</Text>
                </Pressable>
                <Pressable className="flex-[1.6] active:opacity-80" disabled={busy} onPress={onAccept}>
                    <GradientPill className="h-12 rounded-full">
                        <View className="flex-1 flex-row items-center justify-center">
                            <Text className="text-sm font-bold text-slate-950">
                                {busy ? 'Please wait…' : 'Accept Order'}
                            </Text>
                            {!busy ? <ChevronRight size={18} color="#171717" style={{ marginLeft: 2 }} /> : null}
                        </View>
                    </GradientPill>
                </Pressable>
            </View>
        </GlassCard>
    );
}

function OngoingCard({
    order,
    busy,
    onAdvance,
    onOpenMap,
    onCancel,
}: {
    order: RiderOrder;
    busy: boolean;
    onAdvance: () => void;
    onOpenMap: () => void;
    onCancel: () => void;
}) {
    const action = nextAction(order);
    const atShopStage = beforePickup(order);
    // Before pickup the rider deals with the shop; after, with the customer.
    const phone = atShopStage ? order.pickup?.phone_no : order.user?.phone_no;
    return (
        <GlassCard className="mx-5 mb-3 rounded-[28px] p-5">
            <View className="flex-row items-center justify-between">
                <View className="flex-row items-center">
                    <GradientPill className="h-10 w-10 rounded-xl" colors={NAVY_GRADIENT}>
                        <View className="flex-1 items-center justify-center">
                            <Package size={18} color="#FCD34D" />
                        </View>
                    </GradientPill>
                    <View className="ml-2.5">
                        <Text className="text-[11px] text-slate-400">Current delivery</Text>
                        <Text className="text-base font-bold text-slate-950">
                            #{order._id.slice(-6).toUpperCase()}
                        </Text>
                    </View>
                </View>
                {atShopStage ? (
                    <View className="rounded-full bg-amber-100 px-3 py-1">
                        <Text className="text-xs font-bold text-amber-800">
                            {order.rider_stage === 'at_shop' ? 'At the shop' : 'Going to shop'}
                        </Text>
                    </View>
                ) : (
                    <StatusBadge status={order.status} />
                )}
            </View>

            <ProgressSteps order={order} />

            <RouteBlock order={order} />

            <View className="mt-4 flex-row items-center justify-between rounded-2xl bg-amber-50 px-4 py-3">
                <View className="flex-row items-center">
                    <Wallet size={16} color="#b77900" />
                    <Text className="ml-2 text-sm text-slate-700">Collect from customer</Text>
                </View>
                <Text className="text-base font-bold text-slate-950">{money(order.total_price)}</Text>
            </View>

            <View className="mt-4 flex-row items-center gap-2">
                {phone ? (
                    <Pressable
                        onPress={() => Linking.openURL(`tel:${phone}`)}
                        accessibilityLabel={atShopStage ? 'Call shop' : 'Call customer'}
                        className="h-12 w-12 items-center justify-center rounded-full border-[1.5px] border-white bg-white/70 active:opacity-70"
                    >
                        <Phone size={18} color="#b77900" />
                    </Pressable>
                ) : null}
                {/* Before pickup: directions to the shop. After: in-app delivery map. */}
                <Pressable
                    onPress={atShopStage ? () => navigateTo(order.pickup) : onOpenMap}
                    className="h-12 flex-row items-center justify-center rounded-full border-[1.5px] border-white bg-white/70 px-4 active:opacity-70"
                >
                    {atShopStage ? <Store size={18} color="#b77900" /> : <Navigation size={18} color="#b77900" />}
                    <Text className="ml-1.5 text-sm font-semibold text-slate-800">
                        {atShopStage ? 'Shop' : 'Map'}
                    </Text>
                </Pressable>
            </View>

            {action ? (
                <View className="mt-3">
                    <SwipeButton
                        label={action.label}
                        busy={busy}
                        tone={action.status === 'delivered' ? 'success' : 'primary'}
                        onComplete={onAdvance}
                    />
                </View>
            ) : null}

            {/* Kept apart from the main button and clearly outlined, so it isn't hit by mistake */}
            <View className="mt-4 border-t border-slate-200/70 pt-3">
                <Pressable
                    onPress={onCancel}
                    disabled={busy}
                    className="h-11 items-center justify-center self-center rounded-full border border-red-200 bg-red-50/70 px-6 active:opacity-60"
                >
                    <Text className="text-sm font-semibold text-red-600">Cancel delivery</Text>
                </Pressable>
            </View>
        </GlassCard>
    );
}

function EmptyState({ title, subtitle, offline }: { title: string; subtitle: string; offline?: boolean }) {
    return (
        <GlassCard className="mx-5 mt-7 items-center rounded-[28px] py-10">
            <View
                className={`h-28 w-28 items-center justify-center rounded-full ${offline ? 'bg-slate-100' : 'bg-amber-100/70'}`}
            >
                <View
                    className={`h-20 w-20 items-center justify-center rounded-full ${offline ? 'bg-slate-200' : 'bg-amber-200/70'}`}
                >
                    <GradientPill className="h-14 w-14 rounded-full" colors={offline ? ['#94a3b8', '#64748b'] : NAVY_GRADIENT}>
                        <View className="flex-1 items-center justify-center">
                            {offline ? <Power size={24} color="#ffffff" /> : <Bike size={26} color="#FCD34D" />}
                        </View>
                    </GradientPill>
                </View>
            </View>
            <Text className="mt-5 text-base font-bold text-slate-900">{title}</Text>
            <Text className="mt-1 px-8 text-center text-sm text-slate-500">{subtitle}</Text>
        </GlassCard>
    );
}
