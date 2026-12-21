import { Text, View } from 'react-native';
import { MapPin, ReceiptText } from 'lucide-react-native';
import type { Order } from '@/api/orders/order.service';

type OrderInfoCardProps = {
    order?: Order;
    shortId: string;
    addressLabel?: string;
    address?: string;
};

const MAX_ITEMS = 3;

/** Where the order goes and what is in it. */
export function OrderInfoCard({ order, shortId, addressLabel, address }: OrderInfoCardProps) {
    const items = (order?.items ?? []).filter((i) => i.product_id?.title);
    const more = items.length - MAX_ITEMS;

    return (
        <View className="mt-3 rounded-3xl border border-slate-100 bg-white p-3.5">
            {address ? (
                <View className="mb-3.5 flex-row items-center border-b border-slate-100 pb-3.5">
                    <View className="h-11 w-11 items-center justify-center rounded-2xl bg-amber-50">
                        <MapPin size={19} color="#b77900" />
                    </View>
                    <View className="ml-3 flex-1 min-w-0">
                        <Text className="text-xs font-lufga text-slate-500">
                            Delivering to{addressLabel ? ` · ${addressLabel}` : ''}
                        </Text>
                        <Text className="mt-0.5 text-sm font-lufga-semibold text-slate-950" numberOfLines={2}>
                            {address}
                        </Text>
                    </View>
                </View>
            ) : null}

            <View className="flex-row items-center">
                <View className="h-11 w-11 items-center justify-center rounded-2xl bg-amber-50">
                    <ReceiptText size={19} color="#b77900" />
                </View>
                <View className="ml-3 flex-1 min-w-0">
                    <Text className="text-xs font-lufga text-slate-500">Order #{shortId}</Text>
                    <Text className="mt-0.5 text-sm font-lufga-semibold text-slate-950" numberOfLines={1}>
                        {order?.vendors?.join(', ') || 'Your order'}
                    </Text>
                </View>
                {order?.total_price != null ? (
                    <Text className="ml-2 text-base font-lufga-bold text-slate-950">
                        Rs {order.total_price.toLocaleString()}
                    </Text>
                ) : null}
            </View>

            {items.length > 0 ? (
                <View className="mt-3 rounded-2xl bg-slate-50 px-3.5 py-2.5">
                    {items.slice(0, MAX_ITEMS).map((i) => (
                        <View key={i._id} className="flex-row items-center py-1">
                            <Text className="w-8 text-[13px] font-lufga-bold text-[#b77900]">{i.quantity}×</Text>
                            <Text className="flex-1 text-[13px] font-lufga text-slate-700" numberOfLines={1}>
                                {i.product_id.title}
                                {i.variant?.name ? ` · ${i.variant.name}` : ''}
                            </Text>
                        </View>
                    ))}
                    {more > 0 ? (
                        <Text className="py-1 text-xs font-lufga text-slate-500">+{more} more</Text>
                    ) : null}
                </View>
            ) : null}
        </View>
    );
}
