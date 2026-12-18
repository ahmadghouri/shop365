import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ChevronRight, Gift, Share2, Ticket } from 'lucide-react-native';
import { AppBackground } from '@/components/AppBackground';
import { PageHeader } from '@/components/reusable/PageHeader';
import { GlassCard } from '@/components/reusable/GlassCard';
import { GradientPill } from '@/components/reusable/GradientPill';
import { useMyReferrals } from '@/api/referrals/useReferralQueries';
import {
    offerLine,
    shareInvite,
    type ReferralFriend,
    type ReferralInfo,
} from '@/api/referrals/referral.service';

type Props = {
    onBack: () => void;
    onVouchers: () => void;
};

const NAVY: [string, string] = ['#1F2B3D', '#2E3F5A'];

export function InviteFriendsPage({ onBack, onVouchers }: Props) {
    const { data, isLoading, isRefetching, refetch } = useMyReferrals();

    return (
        <AppBackground>
            <SafeAreaView className="flex-1" edges={['top', 'left', 'right']}>
                <PageHeader title="Invite Friends" onBack={onBack} />
                {data ? (
                    <ScrollView
                        className="flex-1"
                        showsVerticalScrollIndicator={false}
                        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 48, gap: 18 }}
                        refreshControl={
                            <RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} tintColor="#EAB308" colors={['#EAB308']} />
                        }
                    >
                        <InviteHero info={data} />
                        {data.enabled ? <HowItWorks info={data} /> : null}
                        <Stats info={data} />
                        <Pressable onPress={onVouchers} className="active:opacity-80">
                            <GlassCard variant="light" className="rounded-3xl">
                                <View className="flex-row items-center bg-white/60 px-4 py-3.5">
                                    <Ticket size={20} color="#b77900" />
                                    <Text className="ml-3 flex-1 font-lufga-semibold text-slate-900">My vouchers</Text>
                                    <ChevronRight size={18} color="#94a3b8" />
                                </View>
                            </GlassCard>
                        </Pressable>
                        {data.friends.length ? <Friends friends={data.friends} /> : null}
                    </ScrollView>
                ) : (
                    <View className="flex-1 items-center justify-center px-8">
                        {isLoading ? (
                            <ActivityIndicator color="#EAB308" />
                        ) : (
                            <>
                                <Text className="text-center font-lufga text-slate-500">
                                    Could not load your invite link. Check your internet and try again.
                                </Text>
                                <Pressable
                                    onPress={() => refetch()}
                                    className="mt-4 rounded-full bg-slate-900 px-6 py-3 active:opacity-80"
                                >
                                    <Text className="font-lufga-semibold text-white">Try again</Text>
                                </Pressable>
                            </>
                        )}
                    </View>
                )}
            </SafeAreaView>
        </AppBackground>
    );
}

function InviteHero({ info }: { info: ReferralInfo }) {
    return (
        <GradientPill className="rounded-[28px]" colors={NAVY}>
            <View className="items-center px-5 pb-5 pt-6">
                <View className="h-16 w-16 items-center justify-center rounded-3xl bg-[#EAB308]">
                    <Gift size={32} color="#1F2B3D" />
                </View>
                <Text className="mt-4 text-center text-2xl font-lufga-bold text-white">
                    {info.enabled ? offerLine(info) : 'Invites are paused'}
                </Text>
                <Text className="mt-1.5 text-center text-sm font-lufga text-slate-300">
                    {info.enabled
                        ? 'Share your link with friends who are new to Shop365.'
                        : 'New invites don\'t earn rewards right now. Vouchers you already have still work.'}
                </Text>

                {info.enabled ? (
                    <>
                        <View className="mt-5 w-full items-center rounded-2xl border border-dashed border-amber-300/60 bg-white/10 px-4 py-3">
                            <Text className="text-xs font-lufga text-slate-300">Your code</Text>
                            {/* selectable: long-press to copy */}
                            <Text selectable className="mt-0.5 text-2xl font-lufga-bold tracking-widest text-amber-300">
                                {info.code}
                            </Text>
                        </View>
                        <Pressable onPress={() => shareInvite(info)} className="mt-4 w-full active:opacity-80">
                            <GradientPill className="h-14 rounded-full">
                                <View className="flex-1 flex-row items-center justify-center">
                                    <Share2 size={18} color="#1F2B3D" />
                                    <Text className="ml-2 text-base font-lufga-bold text-slate-900">Share my link</Text>
                                </View>
                            </GradientPill>
                        </Pressable>
                    </>
                ) : null}
            </View>
        </GradientPill>
    );
}

function HowItWorks({ info }: { info: ReferralInfo }) {
    const minimum = info.min_order_amount > 0 ? ` of Rs ${info.min_order_amount} or more` : '';
    const steps = [
        'Share your link on Facebook, WhatsApp or anywhere else.',
        info.friend_amount > 0
            ? `Your friend signs up with your code and gets Rs ${info.friend_amount} off.`
            : 'Your friend signs up with your code.',
        ...(info.reward_amount > 0
            ? [`When their first order${minimum} is delivered, you get a Rs ${info.reward_amount} voucher.`]
            : []),
    ];
    return (
        <View>
            <Text className="mb-3 text-base font-lufga-semibold text-slate-900">How it works</Text>
            <GlassCard variant="light" className="rounded-3xl">
                <View className="bg-white/60 px-4 py-4" style={{ gap: 14 }}>
                    {steps.map((step, idx) => (
                        <View key={step} className="flex-row items-center">
                            <View className="h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber-100">
                                <Text className="text-sm font-lufga-bold text-amber-700">{idx + 1}</Text>
                            </View>
                            <Text className="ml-3 flex-1 text-sm leading-5 font-lufga text-slate-700">{step}</Text>
                        </View>
                    ))}
                    {info.reward_amount > 0 ? (
                        <Text className="text-xs font-lufga text-slate-500">
                            You can earn up to {info.monthly_limit} rewards a month
                            {info.stats.rewarded_this_month > 0 ? ` (${info.stats.rewarded_this_month} so far)` : ''}.
                        </Text>
                    ) : null}
                </View>
            </GlassCard>
        </View>
    );
}

function Stats({ info }: { info: ReferralInfo }) {
    const stats = [
        { label: 'Joined', value: String(info.stats.invited) },
        { label: 'Waiting', value: String(info.stats.pending) },
        { label: 'You earned', value: `Rs ${info.stats.total_earned.toLocaleString()}` },
    ];
    return (
        <GlassCard variant="light" className="rounded-3xl">
            <View className="flex-row bg-white/60 py-4">
                {stats.map((s, idx) => (
                    <View
                        key={s.label}
                        className={`flex-1 items-center px-1 ${idx ? 'border-l border-slate-200/70' : ''}`}
                    >
                        <Text className="text-lg font-lufga-bold text-slate-950" numberOfLines={1}>
                            {s.value}
                        </Text>
                        <Text className="mt-0.5 text-xs font-lufga text-slate-500">{s.label}</Text>
                    </View>
                ))}
            </View>
        </GlassCard>
    );
}

const FRIEND_STATUS: Record<ReferralFriend['status'], { hint: string; chip: string; text: string }> = {
    pending: { hint: 'Waiting for their first order', chip: 'bg-amber-100', text: 'text-amber-700' },
    rewarded: { hint: 'First order delivered', chip: 'bg-emerald-100', text: 'text-emerald-700' },
    capped: { hint: 'Ordered after your monthly limit', chip: 'bg-slate-100', text: 'text-slate-500' },
};

function Friends({ friends }: { friends: ReferralFriend[] }) {
    return (
        <View>
            <Text className="mb-3 text-base font-lufga-semibold text-slate-900">Your friends</Text>
            <GlassCard variant="light" className="rounded-3xl">
                <View className="bg-white/60 px-4 py-1">
                    {friends.map((friend, idx) => {
                        const status = FRIEND_STATUS[friend.status];
                        return (
                            <View
                                key={friend.id}
                                className={`flex-row items-center py-3 ${idx < friends.length - 1 ? 'border-b border-slate-200/70' : ''}`}
                            >
                                <View className="h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-900">
                                    <Text className="font-lufga-bold text-amber-300">
                                        {friend.name.charAt(0).toUpperCase()}
                                    </Text>
                                </View>
                                <View className="ml-3 flex-1 min-w-0">
                                    <Text className="font-lufga-semibold text-slate-900" numberOfLines={1}>
                                        {friend.name}
                                    </Text>
                                    <Text className="mt-0.5 text-xs font-lufga text-slate-500" numberOfLines={1}>
                                        {status.hint}
                                    </Text>
                                </View>
                                <View className={`ml-2 rounded-full px-3 py-1 ${status.chip}`}>
                                    <Text className={`text-xs font-lufga-semibold ${status.text}`}>
                                        {friend.status === 'rewarded'
                                            ? `+Rs ${friend.reward_amount}`
                                            : friend.status === 'pending'
                                              ? 'Waiting'
                                              : 'No reward'}
                                    </Text>
                                </View>
                            </View>
                        );
                    })}
                </View>
            </GlassCard>
        </View>
    );
}
