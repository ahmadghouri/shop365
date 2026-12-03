import { Pressable, Text, View, useWindowDimensions } from 'react-native';
import { RefreshCw } from 'lucide-react-native';
import { GradientPill } from '@/components/reusable/GradientPill';
import { AnimatedEmptyArt } from '@/components/reusable/AnimatedEmptyArt';
import { NOTIF_FILTERS, type NotifFilter } from './notificationFilters';

type Props = {
    filter: NotifFilter;
    /** "All" tab: reload from the server. */
    onRefresh?: () => void;
    /** Other tabs: jump back to "All". */
    onShowAll?: () => void;
};

/** Friendly empty screen: animated halo + icon, per-tab copy and one action. */
export function NotificationEmptyState({ filter, onRefresh, onShowAll }: Props) {
    const { width } = useWindowDimensions();
    const isSmall = width < 380;
    const meta = NOTIF_FILTERS.find((f) => f.key === filter) ?? NOTIF_FILTERS[0];

    return (
        <View className="items-center px-6 pt-16">
            <AnimatedEmptyArt Icon={meta.Icon} animKey={filter} />

            <Text
                className={`mt-7 text-center font-lufga-bold text-slate-950 ${isSmall ? 'text-lg' : 'text-xl'}`}
            >
                {meta.emptyTitle}
            </Text>
            <Text className="mt-2 max-w-[280px] text-center text-sm leading-5 font-lufga text-slate-500">
                {meta.emptyText}
            </Text>

            {filter === 'all' ? (
                onRefresh ? (
                    <Pressable
                        onPress={onRefresh}
                        className="mt-7 h-11 flex-row items-center rounded-full border-[1.5px] border-white bg-white/60 px-5 active:opacity-70"
                    >
                        <RefreshCw size={15} color="#171717" />
                        <Text className="ml-2 text-sm font-lufga-semibold text-slate-900">Refresh</Text>
                    </Pressable>
                ) : null
            ) : onShowAll ? (
                <GradientPill className="mt-7 h-11 rounded-full">
                    <Pressable onPress={onShowAll} className="flex-1 items-center justify-center px-6 active:opacity-80">
                        <Text className="text-sm font-lufga-bold text-slate-950">See all notifications</Text>
                    </Pressable>
                </GradientPill>
            ) : null}
        </View>
    );
}
