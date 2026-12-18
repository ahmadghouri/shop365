import { Pressable, Text, View } from 'react-native';
import { Gift, Share2 } from 'lucide-react-native';
import { GradientPill } from '@/components/reusable/GradientPill';
import { useMyReferrals } from '@/api/referrals/useReferralQueries';
import { offerLine, shareInvite } from '@/api/referrals/referral.service';

/** Share prompt shown on a delivered order. Hidden until the offer is known and active. */
export function InviteCard() {
    const { data } = useMyReferrals();
    if (!data?.enabled) return null;

    return (
        <Pressable
            className="mt-3 active:opacity-80"
            accessibilityRole="button"
            accessibilityLabel={`Share with friends. ${offerLine(data)}`}
            onPress={() => shareInvite(data)}
        >
            <GradientPill className="rounded-3xl" colors={['#1F2B3D', '#2E3F5A']}>
                <View className="flex-row items-center p-3.5">
                    <View className="h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#EAB308]">
                        <Gift size={22} color="#1F2B3D" />
                    </View>
                    <View className="ml-3 flex-1 min-w-0">
                        <Text className="text-[15px] font-lufga-bold text-white">Share with friends</Text>
                        <Text className="mt-0.5 text-xs font-lufga text-slate-300" numberOfLines={2}>
                            {offerLine(data)}
                        </Text>
                    </View>
                    <View className="ml-2 h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/10">
                        <Share2 size={18} color="#FCD34D" />
                    </View>
                </View>
            </GradientPill>
        </Pressable>
    );
}
