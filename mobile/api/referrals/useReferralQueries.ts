import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '@/lib/authStore';
import {
    checkReferralCode,
    fetchMyReferrals,
    fetchMyVouchers,
    type MyVoucher,
    type ReferralCodeCheck,
    type ReferralInfo,
} from './referral.service';

// The query cache survives logout, so these keys carry the user id: the next
// person to sign in on this phone must never see (or share) someone else's code.
function useUserId() {
    return useAuthStore((s) => String(s.user?._id || s.user?.id || ''));
}

export function useMyReferrals() {
    const userId = useUserId();
    return useQuery<ReferralInfo>({
        queryKey: ['myReferrals', userId],
        queryFn: fetchMyReferrals,
        enabled: !!userId,
        refetchOnMount: 'always',
    });
}

export function useMyVouchers() {
    const userId = useUserId();
    return useQuery<MyVoucher[]>({
        queryKey: ['myVouchers', userId],
        queryFn: fetchMyVouchers,
        enabled: !!userId,
        refetchOnMount: 'always',
    });
}

/** Look up the code typed at signup. Pass '' to skip. */
export function useReferralCodeCheck(code: string) {
    return useQuery<ReferralCodeCheck>({
        queryKey: ['referralCode', code],
        queryFn: () => checkReferralCode(code),
        enabled: !!code,
        retry: false,
    });
}
