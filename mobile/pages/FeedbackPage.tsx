import { useEffect, useState, type ReactNode } from 'react';
import {
    ActivityIndicator,
    Alert,
    Image,
    Pressable,
    RefreshControl,
    ScrollView,
    Text,
    TextInput,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import {
    BadgeCheck,
    Bug,
    Camera,
    CheckCircle2,
    Clock3,
    Heart,
    Lightbulb,
    MessageCircle,
    MessagesSquare,
    Package,
    Send,
    ShieldAlert,
    Star,
    X,
} from 'lucide-react-native';
import { AppBackground } from '@/components/AppBackground';
import { PageHeader } from '@/components/reusable/PageHeader';
import { GlassCard } from '@/components/reusable/GlassCard';
import { GradientPill } from '@/components/reusable/GradientPill';
import { StarRating } from '@/components/orders/StarRating';
import { useKeyboardAwareScroll } from '@/lib/useKeyboardAwareScroll';
import { useOrders } from '@/api/orders/useOrderQueries';
import { useMyFeedback, useSendFeedback } from '@/api/feedback/useFeedback';
import {
    uploadFeedbackPhoto,
    type Feedback,
    type FeedbackStatus,
    type FeedbackType,
} from '@/api/feedback/feedback.service';

type Props = {
    onBack: () => void;
    /** Open on the customer's messages, e.g. from a "team replied" notification. */
    initialTab?: 'new' | 'mine';
};

const NAVY: [string, string] = ['#1F2B3D', '#2E3F5A'];
const MAX_MESSAGE = 1000;
const MAX_PHOTOS = 3;

const TYPES: { id: FeedbackType; label: string; hint: string; Icon: any; color: string; bg: string }[] = [
    { id: 'complaint', label: 'Complaint', hint: 'Something went wrong with an order or service', Icon: ShieldAlert, color: '#DC2626', bg: '#FEE2E2' },
    { id: 'bug', label: 'App problem', hint: 'A screen, button or payment is not working', Icon: Bug, color: '#2563EB', bg: '#DBEAFE' },
    { id: 'suggestion', label: 'Suggestion', hint: 'An idea to make Shop365 better', Icon: Lightbulb, color: '#B45309', bg: '#FEF3C7' },
    { id: 'praise', label: 'Compliment', hint: 'Tell us what you like', Icon: Heart, color: '#16A34A', bg: '#DCFCE7' },
    { id: 'other', label: 'Other', hint: 'Anything else', Icon: MessageCircle, color: '#475569', bg: '#F1F5F9' },
];
const typeMeta = (t: FeedbackType) => TYPES.find((x) => x.id === t) ?? TYPES[4];

const RATING_WORDS = ['', 'Very bad', 'Not good', 'Okay', 'Good', 'Excellent!'];

const STATUS_META: Record<FeedbackStatus, { label: string; color: string; bg: string; Icon: any }> = {
    open: { label: 'Received', color: '#B45309', bg: '#FEF3C7', Icon: Clock3 },
    in_progress: { label: 'In progress', color: '#1D4ED8', bg: '#DBEAFE', Icon: MessagesSquare },
    resolved: { label: 'Resolved', color: '#15803D', bg: '#DCFCE7', Icon: CheckCircle2 },
};

const PLACEHOLDERS: Record<FeedbackType, string> = {
    complaint: 'What happened? e.g. an item was missing, late delivery, wrong price...',
    bug: 'Which screen, and what did you tap? What did you expect to happen?',
    suggestion: 'What would you like us to add or change?',
    praise: 'What did you like?',
    other: 'Write your message...',
};

const formatDate = (iso: string) =>
    new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

const errorMessage = (error: any) => {
    const data = error?.response?.data;
    const first = data?.errors && Object.values(data.errors).flat()[0];
    return (first as string) || data?.message || 'Could not send your message. Check your internet and try again.';
};

export function FeedbackPage({ onBack, initialTab = 'new' }: Props) {
    const [tab, setTab] = useState<'new' | 'mine'>(initialTab);
    const [justSent, setJustSent] = useState(false);
    const myFeedback = useMyFeedback();
    const count = myFeedback.data?.length ?? 0;

    // Hide the "thanks" banner after a few seconds or when leaving the tab.
    useEffect(() => {
        if (!justSent) return;
        if (tab !== 'mine') {
            setJustSent(false);
            return;
        }
        const timer = setTimeout(() => setJustSent(false), 6000);
        return () => clearTimeout(timer);
    }, [justSent, tab]);

    return (
        <AppBackground>
            <SafeAreaView className="flex-1" edges={['top', 'left', 'right']}>
                <PageHeader title="Help & Feedback" onBack={onBack} />
                <View className="mx-5 mb-3 flex-row rounded-full bg-white/70 p-1">
                    <TabButton active={tab === 'new'} label="New message" onPress={() => setTab('new')} />
                    <TabButton
                        active={tab === 'mine'}
                        label={count ? `My messages (${count})` : 'My messages'}
                        onPress={() => setTab('mine')}
                    />
                </View>
                {tab === 'new' ? (
                    <NewFeedbackForm
                        onSent={() => {
                            setJustSent(true);
                            setTab('mine');
                        }}
                    />
                ) : (
                    <MyFeedbackList query={myFeedback} onNew={() => setTab('new')} justSent={justSent} />
                )}
            </SafeAreaView>
        </AppBackground>
    );
}

function TabButton({ active, label, onPress }: { active: boolean; label: string; onPress: () => void }) {
    return (
        <Pressable onPress={onPress} className="flex-1 active:opacity-80">
            {active ? (
                <GradientPill className="h-10 rounded-full" colors={NAVY}>
                    <View className="flex-1 items-center justify-center">
                        <Text className="font-lufga-semibold text-sm text-white">{label}</Text>
                    </View>
                </GradientPill>
            ) : (
                <View className="h-10 items-center justify-center">
                    <Text className="font-lufga-semibold text-sm text-slate-500">{label}</Text>
                </View>
            )}
        </Pressable>
    );
}

function Section({ title, optional, children }: { title: string; optional?: boolean; children: ReactNode }) {
    return (
        <View>
            <View className="mb-2.5 flex-row items-baseline">
                <Text className="text-base font-lufga-semibold text-slate-900">{title}</Text>
                {optional ? <Text className="ml-1.5 text-xs font-lufga text-slate-400">(optional)</Text> : null}
            </View>
            {children}
        </View>
    );
}

type Photo = { localUri: string; url: string };

function NewFeedbackForm({ onSent }: { onSent: () => void }) {
    const { keyboard, scrollProps } = useKeyboardAwareScroll();
    const { data: orders } = useOrders();
    const send = useSendFeedback();

    const [type, setType] = useState<FeedbackType | null>(null);
    const [rating, setRating] = useState(0);
    const [orderId, setOrderId] = useState<string | null>(null);
    const [message, setMessage] = useState('');
    const [photos, setPhotos] = useState<Photo[]>([]);
    const [uploading, setUploading] = useState(false);

    const recentOrders = (orders ?? []).slice(0, 10);
    const trimmed = message.trim();
    const canSend = !!type && trimmed.length >= 5 && !uploading && !send.isPending;

    const addPhoto = async () => {
        const { granted } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!granted) {
            Alert.alert('Permission needed', 'Allow photo access to attach a picture.');
            return;
        }
        const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });
        if (result.canceled || !result.assets?.length) return;
        const localUri = result.assets[0].uri;
        setUploading(true);
        try {
            const url = await uploadFeedbackPhoto(localUri);
            setPhotos((p) => [...p, { localUri, url }].slice(0, MAX_PHOTOS));
        } catch {
            Alert.alert('Upload failed', 'Could not upload the picture. Please try again.');
        } finally {
            setUploading(false);
        }
    };

    const submit = () => {
        if (!type) return;
        send.mutate(
            {
                type,
                rating: rating || null,
                message: trimmed,
                order_id: orderId,
                photos: photos.map((p) => p.url),
            },
            {
                onSuccess: () => {
                    setType(null);
                    setRating(0);
                    setOrderId(null);
                    setMessage('');
                    setPhotos([]);
                    onSent();
                },
                onError: (error) => Alert.alert('Not sent', errorMessage(error)),
            }
        );
    };

    return (
        <ScrollView
            {...scrollProps}
            className="flex-1"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 4, paddingBottom: 32 + keyboard, gap: 22 }}
        >
            {/* Hero */}
            <GradientPill className="rounded-[28px]" colors={NAVY}>
                <View className="flex-row items-center px-5 py-5">
                    <View className="h-14 w-14 items-center justify-center rounded-2xl bg-[#EAB308]">
                        <MessagesSquare size={28} color="#1F2B3D" />
                    </View>
                    <View className="ml-4 flex-1">
                        <Text className="text-lg font-lufga-bold text-white">We're listening</Text>
                        <Text className="mt-0.5 text-[13px] leading-5 font-lufga text-slate-300">
                            Tell us about a problem, an idea or what you love. A real person reads every message.
                        </Text>
                    </View>
                </View>
            </GradientPill>

            {/* Type */}
            <Section title="What is it about?">
                <View className="gap-2.5">
                    {TYPES.map((t) => {
                        const active = type === t.id;
                        return (
                            <Pressable key={t.id} onPress={() => setType(t.id)} className="active:opacity-80">
                                <View
                                    className={`flex-row items-center rounded-2xl border px-3.5 py-3 ${active ? 'border-amber-400 bg-amber-50' : 'border-white bg-white/70'}`}
                                >
                                    <View style={{ backgroundColor: t.bg }} className="h-10 w-10 items-center justify-center rounded-xl">
                                        <t.Icon size={19} color={t.color} />
                                    </View>
                                    <View className="ml-3 flex-1">
                                        <Text className="font-lufga-semibold text-[15px] text-slate-900">{t.label}</Text>
                                        <Text className="text-xs font-lufga text-slate-500" numberOfLines={1}>
                                            {t.hint}
                                        </Text>
                                    </View>
                                    <View
                                        className={`h-5 w-5 items-center justify-center rounded-full border-2 ${active ? 'border-amber-500' : 'border-slate-300'}`}
                                    >
                                        {active ? <View className="h-2.5 w-2.5 rounded-full bg-amber-500" /> : null}
                                    </View>
                                </View>
                            </Pressable>
                        );
                    })}
                </View>
            </Section>

            {/* Rating */}
            <Section title="How do you rate Shop365?" optional>
                <GlassCard variant="light" className="rounded-3xl">
                    <View className="items-center bg-white/60 px-4 py-4">
                        <StarRating value={rating} onChange={(n) => setRating(n === rating ? 0 : n)} size={34} />
                        <Text className="mt-2 text-sm font-lufga-semibold text-slate-600">
                            {rating ? RATING_WORDS[rating] : 'Tap a star'}
                        </Text>
                    </View>
                </GlassCard>
            </Section>

            {/* Related order */}
            {recentOrders.length ? (
                <Section title="Is it about an order?" optional>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
                        {recentOrders.map((o) => {
                            const active = orderId === o._id;
                            return (
                                <Pressable
                                    key={o._id}
                                    onPress={() => setOrderId(active ? null : o._id)}
                                    className="active:opacity-80"
                                >
                                    <View
                                        className={`min-w-[132px] rounded-2xl border px-3 py-2.5 ${active ? 'border-amber-400 bg-amber-50' : 'border-white bg-white/70'}`}
                                    >
                                        <View className="flex-row items-center">
                                            <Package size={14} color={active ? '#B45309' : '#64748b'} />
                                            <Text className="ml-1.5 font-lufga-semibold text-[13px] text-slate-900">
                                                #{o._id.slice(-6).toUpperCase()}
                                            </Text>
                                            {active ? (
                                                <BadgeCheck size={14} color="#B45309" style={{ marginLeft: 4 }} />
                                            ) : null}
                                        </View>
                                        <Text className="mt-1 text-xs font-lufga text-slate-500" numberOfLines={1}>
                                            {o.vendors?.[0] || 'Order'} · Rs {Math.round(o.total_price || 0).toLocaleString()}
                                        </Text>
                                        <Text className="text-[11px] font-lufga text-slate-400">{formatDate(o.createdAt)}</Text>
                                    </View>
                                </Pressable>
                            );
                        })}
                    </ScrollView>
                </Section>
            ) : null}

            {/* Message */}
            <Section title="Your message">
                <TextInput
                    value={message}
                    onChangeText={(v) => setMessage(v.slice(0, MAX_MESSAGE))}
                    placeholder={type ? PLACEHOLDERS[type] : 'Choose a topic above, then write here...'}
                    placeholderTextColor="#94a3b8"
                    multiline
                    textAlignVertical="top"
                    className="min-h-32 rounded-2xl border border-slate-200 bg-white/80 px-4 py-3 text-sm font-lufga text-slate-900"
                />
                <Text className="mt-1.5 self-end text-xs font-lufga text-slate-400">
                    {message.length}/{MAX_MESSAGE}
                </Text>
            </Section>

            {/* Photos */}
            <Section title="Add photos" optional>
                <View className="flex-row gap-3">
                    {photos.map((p, i) => (
                        <View key={p.url} className="h-20 w-20">
                            <Image source={{ uri: p.localUri }} className="h-20 w-20 rounded-2xl bg-slate-100" />
                            <Pressable
                                onPress={() => setPhotos((list) => list.filter((_, j) => j !== i))}
                                hitSlop={8}
                                className="absolute -right-1.5 -top-1.5 h-6 w-6 items-center justify-center rounded-full bg-slate-900 active:opacity-70"
                            >
                                <X size={13} color="#fff" />
                            </Pressable>
                        </View>
                    ))}
                    {photos.length < MAX_PHOTOS ? (
                        <Pressable
                            onPress={addPhoto}
                            disabled={uploading}
                            className="h-20 w-20 items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white/60 active:opacity-70"
                        >
                            {uploading ? (
                                <ActivityIndicator color="#EAB308" />
                            ) : (
                                <>
                                    <Camera size={20} color="#64748b" />
                                    <Text className="mt-1 text-[11px] font-lufga text-slate-500">
                                        {photos.length}/{MAX_PHOTOS}
                                    </Text>
                                </>
                            )}
                        </Pressable>
                    ) : null}
                </View>
            </Section>

            {/* Send */}
            <Pressable onPress={submit} disabled={!canSend} className={canSend ? 'active:opacity-80' : 'opacity-50'}>
                <GradientPill className="h-14 rounded-full">
                    <View className="flex-1 flex-row items-center justify-center">
                        {send.isPending ? (
                            <ActivityIndicator color="#1F2B3D" />
                        ) : (
                            <>
                                <Send size={18} color="#1F2B3D" />
                                <Text className="ml-2 text-base font-lufga-bold text-slate-900">Send message</Text>
                            </>
                        )}
                    </View>
                </GradientPill>
            </Pressable>
            {!type || trimmed.length < 5 ? (
                <Text className="-mt-3 text-center text-xs font-lufga text-slate-400">
                    {!type ? 'Choose what it is about to continue' : 'Write at least 5 characters'}
                </Text>
            ) : null}
        </ScrollView>
    );
}

function MyFeedbackList({
    query,
    onNew,
    justSent,
}: {
    query: ReturnType<typeof useMyFeedback>;
    onNew: () => void;
    justSent: boolean;
}) {
    const { data, isLoading, isError, isRefetching, refetch } = query;

    if (isLoading) {
        return (
            <View className="flex-1 items-center justify-center">
                <ActivityIndicator color="#EAB308" />
            </View>
        );
    }

    return (
        <ScrollView
            className="flex-1"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 4, paddingBottom: 40, gap: 14, flexGrow: 1 }}
            refreshControl={
                <RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} tintColor="#EAB308" colors={['#EAB308']} />
            }
        >
            {justSent ? (
                <View className="flex-row items-center rounded-2xl bg-emerald-50 px-4 py-3">
                    <CheckCircle2 size={22} color="#16A34A" />
                    <View className="ml-3 flex-1">
                        <Text className="font-lufga-semibold text-sm text-emerald-800">Thank you! We got your message.</Text>
                        <Text className="text-xs font-lufga text-emerald-700">Our team usually replies within 24 hours.</Text>
                    </View>
                </View>
            ) : null}
            {isError && !data ? (
                <EmptyState
                    title="Could not load your messages"
                    body="Check your internet and pull down to try again."
                    action="Try again"
                    onAction={() => refetch()}
                />
            ) : !data?.length ? (
                <EmptyState
                    title="No messages yet"
                    body="Complaints, ideas and problem reports you send will show here with our replies."
                    action="Write a message"
                    onAction={onNew}
                />
            ) : (
                data.map((f) => <FeedbackCard key={f.id} item={f} />)
            )}
        </ScrollView>
    );
}

function FeedbackCard({ item }: { item: Feedback }) {
    const t = typeMeta(item.type);
    const s = STATUS_META[item.status] ?? STATUS_META.open;
    return (
        <GlassCard variant="light" className="rounded-3xl">
            <View className="bg-white/60 p-4">
                <View className="flex-row items-center">
                    <View style={{ backgroundColor: t.bg }} className="h-9 w-9 items-center justify-center rounded-xl">
                        <t.Icon size={17} color={t.color} />
                    </View>
                    <View className="ml-2.5 flex-1">
                        <Text className="font-lufga-semibold text-[15px] text-slate-900">{t.label}</Text>
                        <Text className="text-[11px] font-lufga text-slate-400">
                            {formatDate(item.createdAt)}
                            {item.order_ref ? `  ·  Order #${item.order_ref}` : ''}
                        </Text>
                    </View>
                    <View style={{ backgroundColor: s.bg }} className="flex-row items-center rounded-full px-2.5 py-1">
                        <s.Icon size={12} color={s.color} />
                        <Text style={{ color: s.color }} className="ml-1 text-[11px] font-lufga-semibold">
                            {s.label}
                        </Text>
                    </View>
                </View>

                {item.rating ? (
                    <View className="mt-3 flex-row">
                        {[1, 2, 3, 4, 5].map((n) => (
                            <Star key={n} size={14} color="#EAB308" fill={n <= item.rating! ? '#EAB308' : 'transparent'} />
                        ))}
                    </View>
                ) : null}

                <Text className="mt-2.5 text-sm leading-5 font-lufga text-slate-700">{item.message}</Text>

                {item.photos.length ? (
                    <View className="mt-3 flex-row gap-2">
                        {item.photos.map((uri) => (
                            <Image key={uri} source={{ uri }} className="h-16 w-16 rounded-xl bg-slate-100" />
                        ))}
                    </View>
                ) : null}

                {item.admin_reply ? (
                    <View className="mt-3.5 rounded-2xl bg-amber-50 p-3">
                        <View className="flex-row items-center">
                            <View className="h-6 w-6 items-center justify-center rounded-full bg-[#1F2B3D]">
                                <MessagesSquare size={12} color="#EAB308" />
                            </View>
                            <Text className="ml-2 flex-1 text-xs font-lufga-semibold text-slate-900">Shop365 team</Text>
                            {item.replied_at ? (
                                <Text className="text-[11px] font-lufga text-slate-400">{formatDate(item.replied_at)}</Text>
                            ) : null}
                        </View>
                        <Text className="mt-1.5 text-sm leading-5 font-lufga text-slate-700">{item.admin_reply}</Text>
                    </View>
                ) : item.status !== 'resolved' ? (
                    <Text className="mt-3 text-xs font-lufga text-slate-400">We'll reply here and send you a notification.</Text>
                ) : null}
            </View>
        </GlassCard>
    );
}

function EmptyState({ title, body, action, onAction }: { title: string; body: string; action: string; onAction: () => void }) {
    return (
        <View className="flex-1 items-center justify-center px-6 pb-16">
            <View className="h-20 w-20 items-center justify-center rounded-full bg-amber-100">
                <MessagesSquare size={34} color="#B45309" />
            </View>
            <Text className="mt-4 text-center text-lg font-lufga-semibold text-slate-900">{title}</Text>
            <Text className="mt-1 text-center text-sm font-lufga text-slate-500">{body}</Text>
            <Pressable onPress={onAction} className="mt-5 rounded-full bg-slate-900 px-6 py-3 active:opacity-80">
                <Text className="font-lufga-semibold text-white">{action}</Text>
            </Pressable>
        </View>
    );
}
