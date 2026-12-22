import { Modal, Pressable, Text, View } from 'react-native';
import apiClient from '@/api/client';
import { Clock, Store } from 'lucide-react-native';

/** One shop from the server's SHOP_CLOSED answer when placing an order. */
export type ClosedShop = {
    id: string;
    name: string;
    /** inactive: hidden by Shop365 · closed_now: the shop closed itself · outside_hours */
    reason: 'inactive' | 'closed_now' | 'outside_hours';
    /** e.g. "9:00 AM" (empty when the shop has no hours set) */
    opening_time: string;
    closing_time: string;
};

/** The closed shops in a failed order, or null when the error is something else. */
export function closedShopsFromError(err: any): ClosedShop[] | null {
    const data = err?.response?.data;
    if (data?.code !== 'SHOP_CLOSED') return null;
    const shops = data?.details?.shops;
    return Array.isArray(shops) && shops.length ? shops : null;
}

/**
 * Which of these shops can't take an order right now (same rule the server
 * uses when placing it). On a network error it answers "none": placing the
 * order still checks, so the customer is never blocked by a failed check.
 */
export async function fetchClosedShops(businessIds: string[]): Promise<ClosedShop[]> {
    const ids = [...new Set(businessIds.filter(Boolean))];
    if (!ids.length) return [];
    try {
        const { data } = await apiClient.get('/business/closed-check', { params: { ids: ids.join(',') } });
        const shops = data?.data?.shops;
        return Array.isArray(shops) ? shops : [];
    } catch {
        return [];
    }
}

const REASON_TEXT: Record<ClosedShop['reason'], string> = {
    outside_hours: 'Closed right now',
    closed_now: 'Closed for a while by the shop',
    inactive: 'Not taking orders on Shop365',
};

type Props = {
    shops: ClosedShop[] | null;
    onClose: () => void;
    /** 'order': the order was refused · 'checkout': warning before ordering */
    when?: 'order' | 'checkout';
    /** Shown when other, open shops are in the order: go on without the closed ones. */
    onContinueWithout?: () => void;
};

/** Shown when an order can't be placed because a shop is closed. */
export function ShopClosedModal({ shops, onClose, when = 'order', onContinueWithout }: Props) {
    const visible = !!shops?.length;
    const many = (shops?.length ?? 0) > 1;
    const onlyHours = shops?.every((s) => s.reason === 'outside_hours');

    return (
        <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
            <Pressable className="flex-1 items-center justify-center bg-black/45 px-6" onPress={onClose}>
                <Pressable
                    className="w-full rounded-3xl bg-white p-6"
                    style={{ shadowColor: '#0f172a', shadowOpacity: 0.18, shadowRadius: 24, shadowOffset: { width: 0, height: 12 }, elevation: 12 }}
                    onPress={(event) => event.stopPropagation()}
                >
                    <View className="mb-4 h-16 w-16 items-center justify-center self-center rounded-full bg-amber-50">
                        <View className="h-12 w-12 items-center justify-center rounded-full bg-amber-100">
                            <Store size={24} color="#B45309" />
                        </View>
                    </View>
                    <Text className="text-center text-xl font-lufga-bold text-slate-950">
                        {many ? 'Some shops are closed' : 'Shop is closed'}
                    </Text>
                    <Text className="mt-2 text-center text-sm leading-5 font-lufga text-slate-500">
                        {when === 'checkout'
                            ? onContinueWithout
                                ? `You can't order from ${many ? 'these shops' : 'this shop'} right now. Order from the other shops, or come back when ${many ? 'they open' : 'it opens'}.`
                                : `You can't order from ${many ? 'these shops' : 'this shop'} right now. Please come back when ${many ? 'they open' : 'it opens'}.`
                            : onlyHours
                                ? 'Your order was not placed. Please order again when the shop is open.'
                                : 'Your order was not placed. Please try again later or remove these items from your cart.'}
                    </Text>

                    <View className="mt-5 gap-3">
                        {shops?.map((shop) => (
                            <View key={shop.id} className="rounded-2xl border border-slate-100 bg-slate-50 px-4 py-3">
                                <View className="flex-row items-center">
                                    <Text className="flex-1 font-lufga-semibold text-[15px] text-slate-900" numberOfLines={1}>
                                        {shop.name}
                                    </Text>
                                    <View className="ml-2 rounded-full bg-red-100 px-2.5 py-0.5">
                                        <Text className="text-[11px] font-lufga-semibold text-red-700">Closed</Text>
                                    </View>
                                </View>
                                <Text className="mt-0.5 text-xs font-lufga text-slate-500">{REASON_TEXT[shop.reason] ?? 'Closed'}</Text>
                                {shop.reason !== 'inactive' && shop.opening_time && shop.closing_time ? (
                                    <View className="mt-2.5 flex-row gap-2">
                                        <TimeChip label="Opens" value={shop.opening_time} />
                                        <TimeChip label="Closes" value={shop.closing_time} />
                                    </View>
                                ) : null}
                            </View>
                        ))}
                    </View>

                    {onContinueWithout ? (
                        <>
                            <Pressable className="mt-6 items-center justify-center rounded-full bg-slate-900 py-3.5 active:opacity-80" onPress={onContinueWithout}>
                                <Text className="font-lufga-semibold text-white">Checkout without {many ? 'these shops' : 'this shop'}</Text>
                            </Pressable>
                            <Pressable className="mt-2.5 items-center justify-center rounded-full border border-slate-200 bg-slate-50 py-3.5 active:opacity-70" onPress={onClose}>
                                <Text className="font-lufga-semibold text-slate-700">Got it</Text>
                            </Pressable>
                            <Text className="mt-3 text-center text-xs font-lufga text-slate-400">Items from closed shops stay in your cart.</Text>
                        </>
                    ) : (
                        <Pressable className="mt-6 items-center justify-center rounded-full bg-slate-900 py-3.5 active:opacity-80" onPress={onClose}>
                            <Text className="font-lufga-semibold text-white">Got it</Text>
                        </Pressable>
                    )}
                </Pressable>
            </Pressable>
        </Modal>
    );
}

function TimeChip({ label, value }: { label: string; value: string }) {
    return (
        <View className="flex-1 flex-row items-center rounded-xl bg-white px-3 py-2">
            <Clock size={14} color="#64748b" />
            <View className="ml-2">
                <Text className="text-[10px] font-lufga text-slate-400">{label}</Text>
                <Text className="text-[13px] font-lufga-semibold text-slate-800">{value}</Text>
            </View>
        </View>
    );
}
