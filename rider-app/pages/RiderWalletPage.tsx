import { useMemo, useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { ArrowDownLeft, Banknote, BarChart3, Bike, Info, TrendingUp, Wallet, XCircle } from 'lucide-react-native';
import { GlassCard } from '@/components/reusable/GlassCard';
import { GradientPill } from '@/components/reusable/GradientPill';
import { BOTTOM_NAV_SPACE } from '@/components/reusable/BottomNav';
import { useRiderWallet } from '@/lib/riderOrders';

type Period = 'today' | 'week' | 'month' | 'total';

const PERIODS: { key: Period; label: string }[] = [
    { key: 'today', label: 'Today' },
    { key: 'week', label: '7 days' },
    { key: 'month', label: 'This month' },
    { key: 'total', label: 'All time' },
];

const money = (n: number) => `Rs ${Number(n || 0).toLocaleString()}`;

const CHART_HEIGHT = 110;

/** Rider wallet: earnings, cash collected from customers, 7-day chart, recent entries. */
export function RiderWalletPage() {
    const [period, setPeriod] = useState<Period>('week');
    const wallet = useRiderWallet();
    const w = wallet.data;

    const maxDay = useMemo(() => Math.max(1, ...(w?.daily ?? []).map((d) => d.earnings)), [w?.daily]);
    const weekdays = (iso: string) => new Date(iso).toLocaleDateString([], { weekday: 'short' }).slice(0, 2);

    if (wallet.isLoading) {
        return (
            <View className="flex-1 items-center justify-center" style={{ paddingBottom: BOTTOM_NAV_SPACE }}>
                <ActivityIndicator size="large" color="#EAB308" />
            </View>
        );
    }

    if (wallet.isError || !w) {
        return (
            <View className="flex-1 items-center justify-center px-8" style={{ paddingBottom: BOTTOM_NAV_SPACE }}>
                <XCircle size={36} color="#dc2626" />
                <Text className="mt-3 text-base font-bold text-slate-900">Couldn&apos;t load your wallet</Text>
                <Pressable onPress={() => wallet.refetch()} className="mt-4 active:opacity-80">
                    <GradientPill className="rounded-full">
                        <Text className="px-6 py-2.5 font-semibold text-slate-950">Try again</Text>
                    </GradientPill>
                </Pressable>
            </View>
        );
    }

    const periodLabel = PERIODS.find((p) => p.key === period)!.label;

    return (
        <ScrollView
            className="flex-1"
            contentContainerStyle={{ paddingBottom: BOTTOM_NAV_SPACE }}
            showsVerticalScrollIndicator={false}
            refreshControl={
                <RefreshControl
                    refreshing={wallet.isRefetching}
                    onRefresh={() => {
                        wallet.refetch();
                    }}
                    tintColor="#EAB308"
                    colors={['#EAB308']}
                />
            }
        >
            <View className="px-5 pt-3">
                <Text className="text-2xl font-bold text-slate-950">Wallet</Text>
                <Text className="text-sm text-slate-500">Your earnings and cash</Text>
            </View>

            {/* Balance card */}
            <View className="mx-5 mt-4">
                <GradientPill className="rounded-[28px]">
                    <View className="absolute -right-12 -top-14 h-44 w-44 rounded-full bg-white/25" />
                    <View className="absolute -bottom-16 -left-10 h-36 w-36 rounded-full bg-white/15" />
                    <View className="p-5">
                        <View className="flex-row items-center justify-between">
                            <View className="flex-row items-center">
                                <View className="h-10 w-10 items-center justify-center rounded-2xl bg-slate-950">
                                    <Wallet size={19} color="#EAB308" />
                                </View>
                                <Text className="ml-2.5 text-sm font-semibold text-slate-800">Total earnings</Text>
                            </View>
                            <View className="flex-row items-center rounded-full bg-white/50 px-2.5 py-1">
                                <Bike size={13} color="#0f172a" />
                                <Text className="ml-1 text-xs font-semibold text-slate-900">
                                    {w.deliveries.total} deliver{w.deliveries.total === 1 ? 'y' : 'ies'}
                                </Text>
                            </View>
                        </View>
                        <Text className="mt-4 text-[40px] font-extrabold leading-[46px] text-slate-950" numberOfLines={1} adjustsFontSizeToFit>
                            {money(w.earnings.total)}
                        </Text>
                        <View className="mt-4 flex-row rounded-2xl bg-white/45 py-2.5">
                            <MiniStat label="Today" value={money(w.earnings.today)} />
                            <View className="my-1 w-px bg-slate-900/10" />
                            <MiniStat label="7 days" value={money(w.earnings.week)} />
                            <View className="my-1 w-px bg-slate-900/10" />
                            <MiniStat label="This month" value={money(w.earnings.month)} />
                        </View>
                    </View>
                </GradientPill>
            </View>

            {/* Period chips */}
            <View className="mx-5 mt-5 flex-row rounded-2xl border-[1.5px] border-white bg-white/60 p-1">
                {PERIODS.map((p) => {
                    const on = period === p.key;
                    return (
                        <Pressable
                            key={p.key}
                            onPress={() => setPeriod(p.key)}
                            className={`flex-1 items-center rounded-xl py-2.5 active:opacity-80 ${on ? 'bg-slate-950' : ''}`}
                        >
                            <Text className={`text-xs font-semibold ${on ? 'text-white' : 'text-slate-600'}`}>{p.label}</Text>
                        </Pressable>
                    );
                })}
            </View>

            {/* Earned / deliveries / cash for the chosen period */}
            <GlassCard className="mx-5 mt-3 rounded-[24px] px-1 py-4">
                <View className="flex-row">
                    <Tile
                        icon={<TrendingUp size={17} color="#047857" />}
                        iconBg="bg-emerald-50"
                        label="Earned"
                        value={money(w.earnings[period])}
                        valueClass="text-emerald-700"
                    />
                    <View className="my-1 w-px bg-slate-200/80" />
                    <Tile
                        icon={<Bike size={17} color="#b77900" />}
                        iconBg="bg-amber-50"
                        label="Deliveries"
                        value={`${w.deliveries[period]}`}
                    />
                    <View className="my-1 w-px bg-slate-200/80" />
                    <Tile
                        icon={<Banknote size={17} color="#0369a1" />}
                        iconBg="bg-sky-50"
                        label="Cash collected"
                        value={money(w.cash_collected[period])}
                    />
                </View>
                <View className="mx-3 mt-4 flex-row items-start rounded-2xl bg-sky-50/80 px-3 py-2.5">
                    <Info size={14} color="#0369a1" style={{ marginTop: 1 }} />
                    <Text className="ml-2 flex-1 text-[11px] leading-4 text-sky-900">
                        Cash collected ({periodLabel.toLowerCase()}) is cash on delivery from customers. Hand it over as
                        agreed with the restaurant / office.
                    </Text>
                </View>
            </GlassCard>

            {/* 7-day chart */}
            <GlassCard className="mx-5 mt-3 rounded-[24px]">
                <View className="flex-row items-center justify-between">
                    <View className="flex-row items-center">
                        <View className="h-9 w-9 items-center justify-center rounded-2xl bg-slate-950">
                            <BarChart3 size={17} color="#EAB308" />
                        </View>
                        <View className="ml-2.5">
                            <Text className="text-sm font-bold text-slate-950">Last 7 days</Text>
                            <Text className="text-[11px] text-slate-500">Avg {money(Math.round(w.earnings.week / 7))} / day</Text>
                        </View>
                    </View>
                    <View className="rounded-full bg-emerald-50 px-2.5 py-1">
                        <Text className="text-xs font-bold text-emerald-700">{money(w.earnings.week)}</Text>
                    </View>
                </View>
                <View className="mt-4" style={{ height: CHART_HEIGHT + 34 }}>
                    {/* Light guide lines */}
                    {[0, 0.5, 1].map((f) => (
                        <View
                            key={f}
                            className="absolute left-0 right-0 border-t border-dashed border-slate-200"
                            style={{ bottom: 22 + f * CHART_HEIGHT }}
                        />
                    ))}
                    <View className="flex-1 flex-row items-end justify-between">
                        {w.daily.map((d, i) => {
                            const h = d.earnings > 0 ? Math.max(6, (d.earnings / maxDay) * CHART_HEIGHT) : 4;
                            const isToday = i === w.daily.length - 1;
                            return (
                                <View key={d.date} className="flex-1 items-center">
                                    <Text className="mb-1 text-[9px] font-semibold text-slate-500" numberOfLines={1}>
                                        {d.earnings > 0 ? Number(d.earnings).toLocaleString() : ''}
                                    </Text>
                                    <View
                                        style={{ height: h, width: 20, borderTopLeftRadius: 8, borderTopRightRadius: 8, borderBottomLeftRadius: 3, borderBottomRightRadius: 3 }}
                                        className={d.earnings > 0 ? (isToday ? 'bg-[#EAB308]' : 'bg-slate-900') : 'bg-slate-200'}
                                    />
                                    <Text className={`mt-1.5 text-[11px] ${isToday ? 'font-bold text-slate-950' : 'text-slate-500'}`}>
                                        {isToday ? 'Today' : weekdays(d.date)}
                                    </Text>
                                </View>
                            );
                        })}
                    </View>
                </View>
            </GlassCard>

            {/* Recent entries */}
            <View className="mx-5 mb-2.5 mt-6 flex-row items-center">
                <View className="mr-2 h-4 w-1.5 rounded-full bg-slate-950" />
                <Text className="text-sm font-bold text-slate-900">Recent earnings</Text>
                {w.recent.length ? (
                    <Text className="ml-1.5 text-xs text-slate-400">{w.recent.length}</Text>
                ) : null}
            </View>
            {w.recent.length ? (
                <GlassCard className="mx-5 rounded-[24px] px-4 py-1">
                    {w.recent.map((r, idx) => (
                        <View
                            key={r.order_id}
                            className={`flex-row items-center py-3 ${idx < w.recent.length - 1 ? 'border-b border-slate-200/70' : ''}`}
                        >
                            <View className="h-10 w-10 items-center justify-center rounded-2xl bg-emerald-50">
                                <ArrowDownLeft size={18} color="#047857" />
                            </View>
                            <View className="ml-3 flex-1 min-w-0">
                                <Text className="text-sm font-semibold text-slate-950" numberOfLines={1}>
                                    Delivery #{String(r.order_id).slice(-6).toUpperCase()}
                                </Text>
                                <Text className="text-xs text-slate-500" numberOfLines={1}>
                                    {r.business_name ? `${r.business_name} · ` : ''}
                                    {r.delivered_at
                                        ? new Date(r.delivered_at).toLocaleString([], {
                                              day: 'numeric',
                                              month: 'short',
                                              hour: 'numeric',
                                              minute: '2-digit',
                                          })
                                        : ''}
                                </Text>
                            </View>
                            <View className="items-end">
                                <Text className="text-sm font-bold text-emerald-600">+{money(r.amount)}</Text>
                                <Text className="text-[11px] text-slate-400">cash {money(r.order_total)}</Text>
                            </View>
                        </View>
                    ))}
                </GlassCard>
            ) : (
                <GlassCard className="mx-5 items-center rounded-[24px] py-9">
                    <View className="h-16 w-16 items-center justify-center rounded-full bg-amber-50">
                        <Wallet size={28} color="#b77900" />
                    </View>
                    <Text className="mt-3 text-sm font-semibold text-slate-800">No earnings yet</Text>
                    <Text className="mt-0.5 text-xs text-slate-500">Complete a delivery to see it here.</Text>
                </GlassCard>
            )}
        </ScrollView>
    );
}

function MiniStat({ label, value }: { label: string; value: string }) {
    return (
        <View className="flex-1 items-center px-2">
            <Text className="text-[11px] text-slate-700">{label}</Text>
            <Text className="mt-0.5 text-sm font-bold text-slate-950" numberOfLines={1} adjustsFontSizeToFit>
                {value}
            </Text>
        </View>
    );
}

function Tile({
    icon,
    iconBg,
    label,
    value,
    valueClass = 'text-slate-950',
}: {
    icon: ReactNode;
    iconBg: string;
    label: string;
    value: string;
    valueClass?: string;
}) {
    return (
        <View className="flex-1 items-center px-2">
            <View className={`h-9 w-9 items-center justify-center rounded-2xl ${iconBg}`}>{icon}</View>
            <Text className={`mt-2 text-base font-bold ${valueClass}`} numberOfLines={1} adjustsFontSizeToFit>
                {value}
            </Text>
            <Text className="text-[11px] text-slate-500" numberOfLines={1}>
                {label}
            </Text>
        </View>
    );
}
