import { Share } from 'react-native';
import api from '@/api/client';

export type ReferralFriend = {
    id: string;
    name: string;
    /** pending = no qualifying order yet, capped = inviter had reached the monthly limit */
    status: 'pending' | 'rewarded' | 'capped';
    reward_amount: number;
    joined_at: string;
    completed_at?: string | null;
};

export type ReferralInfo = {
    /** False while the admin has paused the programme. */
    enabled: boolean;
    code: string;
    link: string;
    reward_amount: number;
    friend_amount: number;
    min_order_amount: number;
    monthly_limit: number;
    stats: {
        invited: number;
        pending: number;
        rewarded: number;
        rewarded_this_month: number;
        total_earned: number;
    };
    friends: ReferralFriend[];
};

export type ReferralCodeCheck = {
    valid: boolean;
    invited_by?: string;
    friend_amount?: number;
    min_order_amount?: number;
};

/** A personal voucher (once, at any shop), or a shop's voucher when it has a business_id. */
export type MyVoucher = {
    _id: string;
    code: string;
    discount_amount: number;
    min_purchase_amount: number;
    expiry_date: string;
    source?: 'referral_reward' | 'referral_welcome';
    business_id?: string;
};

export async function fetchMyReferrals(): Promise<ReferralInfo> {
    const { data } = await api.get('/referrals/me');
    return data.data;
}

export async function checkReferralCode(code: string): Promise<ReferralCodeCheck> {
    const { data } = await api.get(`/referrals/check/${encodeURIComponent(code)}`);
    return data.data;
}

export async function fetchMyVouchers(): Promise<MyVoucher[]> {
    const { data } = await api.get('/my-vouchers');
    return data?.data ?? [];
}

/** Look up a voucher code typed at checkout. Fails with the server's reason. */
export async function verifyVoucherCode(code: string): Promise<MyVoucher> {
    const { data } = await api.get(`/vouchers/verify/${encodeURIComponent(code.trim())}`);
    return data.data.voucher;
}

type Amounts = Pick<ReferralInfo, 'reward_amount' | 'friend_amount'>;

/** One-line offer, e.g. "You both get Rs 100". Either amount can be 0. */
export function offerLine({ reward_amount: mine, friend_amount: theirs }: Amounts): string {
    if (mine > 0 && mine === theirs) return `You both get Rs ${mine}`;
    if (mine > 0 && theirs > 0) return `You get Rs ${mine}, your friend gets Rs ${theirs}`;
    if (mine > 0) return `You get Rs ${mine} for every friend`;
    if (theirs > 0) return `Your friend gets Rs ${theirs} off`;
    return 'Invite your friends to Shop365';
}

/** Open the phone's share sheet (Facebook, WhatsApp, copy, …) with the invite link. */
export async function shareInvite(info: ReferralInfo): Promise<void> {
    const gift = info.friend_amount > 0 ? ` and get Rs ${info.friend_amount} off` : '';
    await Share.share({
        message: `Order from your local shops on Shop365${gift}! Sign up with my code ${info.code}: ${info.link}`,
    }).catch(() => {}); // closed or unavailable: nothing to do
}
