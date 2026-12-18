import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ticket, UserPlus } from 'lucide-react-native';
import { AppBackground } from '@/components/AppBackground';
import { PageHeader } from '@/components/reusable/PageHeader';
import { GlassCard } from '@/components/reusable/GlassCard';
import { GradientPill } from '@/components/reusable/GradientPill';
import { useMyVouchers } from '@/api/referrals/useReferralQueries';
import type { MyVoucher } from '@/api/referrals/referral.service';

type Props = {
    onBack: () => void;
    onInviteFriends: () => void;
};

/** The customer's unused vouchers. They are applied at checkout. */
export function VouchersPage({ onBack, onInviteFriends }: Props) {
    const { data: vouchers, isLoading, isRefetching, refetch } = useMyVouchers();

    return (
        <AppBackground>
            <SafeAreaView className="flex-1" edges={['top', 'left', 'right']}>
                <PageHeader title="My Vouchers" subtitle="Use them at checkout, at any shop" onBack={onBack} />
                <ScrollView
                    className="flex-1"
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 20, paddingTop: 8, paddingBottom: 48, gap: 12 }}
                    refreshControl={
                        <RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} tintColor="#EAB308" colors={['#EAB308']} />
                    }
                >
                    {vouchers?.length ? (
                        vouchers.map((v) => <VoucherCard key={v._id} voucher={v} />)
                    ) : (
                        <View className="flex-1 items-center justify-center px-6 pb-24">
                            {isLoading ? (
                                <ActivityIndicator color="#EAB308" />
                            ) : (
                                <>
                                    <View className="h-16 w-16 items-center justify-center rounded-full bg-amber-100">
                                        <Ticket size={28} color="#b77900" />
                                    </View>
                                    <Text className="mt-4 text-lg font-lufga-bold text-slate-900">
                                        {vouchers ? 'No vouchers yet' : 'Could not load your vouchers'}
                                    </Text>
                                    <Text className="mt-1 text-center text-sm font-lufga text-slate-500">
                                        {vouchers
                                            ? 'Invite a friend to Shop365 to earn one.'
                                            : 'Check your internet and try again.'}
                                    </Text>
                                    <Pressable
                                        onPress={vouchers ? onInviteFriends : () => refetch()}
                                        className="mt-5 active:opacity-80"
                                    >
                                        <GradientPill className="h-12 rounded-full">
                                            <View className="flex-1 flex-row items-center justify-center px-6">
                                                {vouchers ? <UserPlus size={17} color="#1F2B3D" /> : null}
                                                <Text className="ml-2 font-lufga-bold text-slate-900">
                                                    {vouchers ? 'Invite friends' : 'Try again'}
                                                </Text>
                                            </View>
                                        </GradientPill>
                                    </Pressable>
                                </>
                            )}
                        </View>
                    )}
                </ScrollView>
            </SafeAreaView>
        </AppBackground>
    );
}

function VoucherCard({ voucher }: { voucher: MyVoucher }) {
    const expires = new Date(voucher.expiry_date).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    });
    return (
        <GlassCard variant="light" className="rounded-3xl">
            <View className="flex-row items-center bg-white/60 p-4">
                <GradientPill className="h-16 w-20 shrink-0 rounded-2xl" colors={['#1F2B3D', '#2E3F5A']}>
                    <View className="h-full w-full items-center justify-center">
                        <Text className="text-lg font-lufga-bold text-amber-300">Rs {voucher.discount_amount}</Text>
                        <Text className="text-[10px] font-lufga text-slate-300">OFF</Text>
                    </View>
                </GradientPill>
                <View className="ml-4 flex-1 min-w-0">
                    <Text className="font-lufga-semibold text-slate-900" numberOfLines={1}>
                        {voucher.source === 'referral_welcome' ? 'Welcome gift' : 'Friend invite reward'}
                    </Text>
                    <Text className="mt-0.5 text-xs font-lufga text-slate-500">
                        {voucher.min_purchase_amount > 0
                            ? `On Rs ${voucher.min_purchase_amount} or more from one shop`
                            : 'On any order'}
                    </Text>
                    <Text className="mt-0.5 text-xs font-lufga text-slate-500">Valid until {expires}</Text>
                    <Text className="mt-1 text-xs font-lufga-semibold text-amber-700">{voucher.code.toUpperCase()}</Text>
                </View>
            </View>
        </GlassCard>
    );
}
