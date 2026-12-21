import { Image, Linking, Pressable, Text, View } from 'react-native';
import { Bike, MessageCircle, Phone, Store } from 'lucide-react-native';
import { GradientPill } from '@/components/reusable/GradientPill';
import type { OrderRider } from '@/api/orders/order.service';

type CourierCardProps = {
    rider?: OrderRider | null;
    shopName?: string;
    status: string;
};

/** Who brings the order: the rider (with call and message), the shop itself, or nobody yet. */
export function CourierCard({ rider, shopName, status }: CourierCardProps) {
    const onTheWay = status === 'picked_up' || status === 'out_for_delivery';
    const delivered = status === 'delivered';
    if (!rider && status === 'cancelled') return null;

    // Past the shop's door without a rider means the shop delivers it itself.
    const byShop = !rider && (onTheWay || delivered);
    const title = rider
        ? rider.name
        : byShop
            ? shopName || 'The shop'
            : 'Rider not assigned yet';
    const subtitle = rider
        ? 'Your rider'
        : byShop
            ? delivered ? 'Delivered by the shop' : 'The shop is delivering this order'
            : 'You will see the rider here soon';
    const phone = rider?.phone_no;
    const FallbackIcon = byShop ? Store : Bike;

    return (
        <View className="mt-3 flex-row items-center rounded-3xl border border-slate-100 bg-white p-3.5">
            <View className="h-12 w-12 items-center justify-center overflow-hidden rounded-full bg-amber-50">
                {rider?.image ? (
                    <Image source={{ uri: rider.image }} className="h-12 w-12" resizeMode="cover" />
                ) : (
                    <FallbackIcon size={21} color="#b77900" />
                )}
            </View>

            <View className="ml-3 flex-1 min-w-0">
                <Text className="text-[15px] font-lufga-bold text-slate-950" numberOfLines={1}>
                    {title}
                </Text>
                <Text className="mt-0.5 text-xs font-lufga text-slate-500" numberOfLines={1}>
                    {subtitle}
                </Text>
            </View>

            {phone ? (
                <>
                    <Pressable
                        className="ml-2 h-11 w-11 items-center justify-center rounded-full bg-slate-100 active:opacity-70"
                        accessibilityRole="button"
                        accessibilityLabel={`Message ${title}`}
                        onPress={() => Linking.openURL(`sms:${phone}`)}
                    >
                        <MessageCircle size={18} color="#0f172a" />
                    </Pressable>
                    <Pressable
                        className="ml-2 active:opacity-70"
                        accessibilityRole="button"
                        accessibilityLabel={`Call ${title}`}
                        onPress={() => Linking.openURL(`tel:${phone}`)}
                    >
                        <GradientPill className="h-11 w-11 rounded-full">
                            <View className="flex-1 items-center justify-center">
                                <Phone size={18} color="#171717" />
                            </View>
                        </GradientPill>
                    </Pressable>
                </>
            ) : null}
        </View>
    );
}
