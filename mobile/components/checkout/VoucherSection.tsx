import { useState } from 'react';
import { ActivityIndicator, Pressable, Text, TextInput, View } from 'react-native';
import { Ticket } from 'lucide-react-native';
import { GlassCard } from '@/components/reusable/GlassCard';
import { Radio, SectionTitle, rs, type CheckoutVendor } from '@/components/checkout/CheckoutSections';
import { useMyVouchers } from '@/api/referrals/useReferralQueries';
import { verifyVoucherCode, type MyVoucher } from '@/api/referrals/referral.service';

/**
 * Vouchers at checkout: the customer's own, plus a shop voucher added by code.
 * Same rule as the server: a shop voucher goes to that shop's order, any other
 * to the largest shop order, and that order must reach the voucher's minimum
 * by itself. The server checks it again when the order is placed.
 */
export function useCheckoutVoucher(vendors: CheckoutVendor[]) {
    const { data: mine = [], refetch } = useMyVouchers();
    const [added, setAdded] = useState<MyVoucher | null>(null);
    const [selectedId, setSelectedId] = useState('');

    const largestOrder = Math.max(0, ...vendors.map((v) => v.subtotal));
    const shopOf = (voucher: MyVoucher) => vendors.find((v) => v.id === voucher.business_id);
    const orderFor = (voucher: MyVoucher) =>
        voucher.business_id ? shopOf(voucher)?.subtotal ?? 0 : largestOrder;

    const vouchers = added && !mine.some((v) => v._id === added._id) ? [...mine, added] : mine;
    const options = vouchers.map((voucher) => ({
        voucher,
        shopName: shopOf(voucher)?.name,
        /** Rs still needed to use it; 0 or less = usable. */
        missing: voucher.min_purchase_amount - orderFor(voucher),
    }));
    const applied = options.find((o) => o.voucher._id === selectedId && o.missing <= 0 && orderFor(o.voucher) > 0)?.voucher;

    /** Add a typed code and select it. Throws an error with a message to show. */
    const addCode = async (code: string) => {
        const voucher = await verifyVoucherCode(code);
        if (voucher.business_id && !shopOf(voucher)) throw new Error('This voucher is for a different shop.');
        setAdded(voucher);
        setSelectedId(voucher._id);
    };

    return {
        options,
        selectedId: applied?._id ?? '',
        toggle: (id: string) => setSelectedId((current) => (current === id ? '' : id)),
        addCode,
        code: applied?.code,
        discount: applied ? Math.min(applied.discount_amount, orderFor(applied)) : 0,
        /** After a failed order: the voucher may have expired or been used. */
        refresh: () => {
            setAdded(null);
            refetch();
        },
    };
}

export type CheckoutVoucher = ReturnType<typeof useCheckoutVoucher>;

export function VoucherSection({ voucher }: { voucher: CheckoutVoucher }) {
    const { options, selectedId, toggle, addCode } = voucher;
    const [code, setCode] = useState('');
    const [checking, setChecking] = useState(false);
    const [error, setError] = useState('');
    const canApply = !!code.trim() && !checking;

    const apply = async () => {
        if (!canApply) return;
        setChecking(true);
        setError('');
        try {
            await addCode(code);
            setCode('');
        } catch (err: any) {
            setError(err?.response?.data?.message || (err?.request ? 'No internet connection. Please try again.' : err?.message));
        } finally {
            setChecking(false);
        }
    };

    return (
        <View>
            <SectionTitle icon={<Ticket size={16} color="#b77900" />} title="Use a voucher" />
            <GlassCard variant="light" className="rounded-3xl">
                <View className="px-4 py-1">
                    {options.map(({ voucher: v, shopName, missing }) => {
                        const usable = missing <= 0;
                        const selected = selectedId === v._id;
                        const label = v.business_id
                            ? `For ${shopName ?? 'another shop'}`
                            : v.source === 'referral_welcome'
                              ? 'Welcome gift'
                              : 'Friend invite reward';
                        return (
                            <Pressable
                                key={v._id}
                                disabled={!usable}
                                onPress={() => toggle(v._id)}
                                accessibilityRole="checkbox"
                                accessibilityState={{ checked: selected, disabled: !usable }}
                                className="flex-row items-center border-b border-slate-100 py-3"
                                style={{ opacity: usable ? 1 : 0.6 }}
                            >
                                <View
                                    className={`mr-3 h-10 w-10 items-center justify-center rounded-2xl ${selected ? 'bg-amber-100' : 'bg-slate-100'}`}
                                >
                                    <Ticket size={18} color={selected ? '#b77900' : '#64748b'} />
                                </View>
                                <View className="mr-3 flex-1 min-w-0">
                                    <Text className="font-lufga-semibold text-slate-900">{rs(v.discount_amount)} off</Text>
                                    <Text className="mt-0.5 text-xs font-lufga text-slate-500">
                                        {usable
                                            ? label
                                            : `Add ${rs(missing)} more from ${v.business_id ? shopName ?? 'its shop' : 'one shop'} to use this`}
                                    </Text>
                                </View>
                                <Radio selected={selected} />
                            </Pressable>
                        );
                    })}

                    <View className="flex-row items-center py-3">
                        <TextInput
                            className="mr-2 h-12 flex-1 rounded-full bg-white px-4 font-lufga text-slate-900"
                            placeholder="Voucher code"
                            placeholderTextColor="#94a3b8"
                            accessibilityLabel="Voucher code"
                            autoCapitalize="characters"
                            autoCorrect={false}
                            returnKeyType="done"
                            value={code}
                            onChangeText={(text) => {
                                setCode(text);
                                setError('');
                            }}
                            onSubmitEditing={apply}
                        />
                        <Pressable
                            onPress={apply}
                            disabled={!canApply}
                            accessibilityRole="button"
                            className="h-12 min-w-[84px] items-center justify-center rounded-full bg-[#1F2B3D] px-5 active:opacity-80"
                            style={{ opacity: canApply ? 1 : 0.5 }}
                        >
                            {checking ? (
                                <ActivityIndicator size="small" color="#fff" />
                            ) : (
                                <Text className="font-lufga-semibold text-white">Apply</Text>
                            )}
                        </Pressable>
                    </View>
                    {error ? <Text className="pb-3 text-xs font-lufga text-red-600">{error}</Text> : null}
                </View>
            </GlassCard>
        </View>
    );
}
