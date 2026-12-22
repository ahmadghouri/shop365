import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Alert, Image, Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useKeyboardHeight } from '@/lib/useKeyboardHeight';
import { CheckCircle2, Star, X } from 'lucide-react-native';
import { GradientPill } from '@/components/reusable/GradientPill';
import { StarRating } from '@/components/orders/StarRating';
import { submitReview, submitRiderReview } from '@/api/reviews/review.service';

type ReviewModalProps = {
    visible: boolean;
    orderId: string;
    /** Vendor to review (null if it can't be determined). */
    businessId?: string | null;
    /** Rider to review (null if the order had no rider). */
    riderName?: string | null;
    riderImage?: string | null;
    hasRider?: boolean;
    onClose: () => void;
    onSubmitted?: () => void;
};

/** After delivery: rate the order/vendor and (if present) the rider. */
export function ReviewModal({
    visible,
    orderId,
    businessId,
    riderName,
    riderImage,
    hasRider,
    onClose,
    onSubmitted,
}: ReviewModalProps) {
    const keyboard = useKeyboardHeight();
    const queryClient = useQueryClient();
    const [orderRating, setOrderRating] = useState(0);
    const [orderComment, setOrderComment] = useState('');
    const [riderRating, setRiderRating] = useState(0);
    const [riderComment, setRiderComment] = useState('');
    const [submitting, setSubmitting] = useState(false);
    /** Review saved: the popup shows the "Thank you" screen. */
    const [done, setDone] = useState(false);

    // Leave the thank-you screen. Tell the page only now: it hides this popup once reviewed.
    const finish = () => {
        setDone(false);
        // The order details are kept for a few minutes: mark them reviewed now, or
        // "Rate your experience" comes back when this order is opened again.
        queryClient.setQueryData(['order', orderId], (old: any) =>
            old
                ? { ...old, reviewed: old.reviewed || !!businessId, rider_reviewed: old.rider_reviewed || !!hasRider }
                : old
        );
        void queryClient.invalidateQueries({ queryKey: ['order', orderId] });
        void queryClient.invalidateQueries({ queryKey: ['myReviews'] });
        void queryClient.invalidateQueries({ queryKey: ['productReviews'] });
        onSubmitted?.();
        onClose();
    };

    const handleSubmit = async () => {
        if (businessId && orderRating < 1) {
            Alert.alert('Rate your order', 'Please tap the stars to rate your order.');
            return;
        }
        if (hasRider && riderRating < 1) {
            Alert.alert('Rate your rider', 'Please tap the stars to rate your rider.');
            return;
        }

        setSubmitting(true);
        try {
            // Comments are optional, stars are enough.
            if (businessId) {
                await submitReview({
                    business_id: businessId,
                    order_id: orderId,
                    rating: orderRating,
                    comments: orderComment.trim(),
                });
            }
            if (hasRider) {
                await submitRiderReview({
                    order_id: orderId,
                    rating: riderRating,
                    comments: riderComment.trim(),
                });
            }
            setDone(true);
        } catch (err: any) {
            const msg =
                err?.response?.data?.message ||
                'Could not submit your review. Please try again.';
            Alert.alert('Review failed', msg);
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <Modal visible={visible} transparent animationType="fade" onRequestClose={done ? finish : onClose} statusBarTranslucent navigationBarTranslucent>
            {done ? (
                <ThankYou
                    orderRating={businessId ? orderRating : 0}
                    riderRating={hasRider ? riderRating : 0}
                    onDone={finish}
                />
            ) : (
            <View className="flex-1 items-center justify-center bg-black/50 px-6" style={{ paddingBottom: keyboard, paddingTop: keyboard ? 40 : 0 }}>
                <View className="max-h-[85%] w-full max-w-md rounded-3xl bg-white p-6">
                    <View className="flex-row items-center justify-between">
                        <Text className="text-xl font-lufga-bold text-slate-900">
                            Rate your experience
                        </Text>
                        <Pressable onPress={onClose} className="p-1 active:opacity-60">
                            <X size={20} color="#64748b" />
                        </Pressable>
                    </View>

                    <ScrollView showsVerticalScrollIndicator={false} className="mt-2">
                        {/* Order / vendor */}
                        {businessId ? (
                            <View className="mt-3">
                                <Text className="text-sm font-lufga-semibold text-slate-900">
                                    How was your order?
                                </Text>
                                <View className="mt-3">
                                    <StarRating value={orderRating} onChange={setOrderRating} />
                                </View>
                                <TextInput
                                    value={orderComment}
                                    onChangeText={setOrderComment}
                                    placeholder="Tell us about your order (optional)"
                                    placeholderTextColor="#94a3b8"
                                    multiline
                                    className="mt-3 min-h-16 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-lufga text-slate-900"
                                    style={{ textAlignVertical: 'top' }}
                                />
                            </View>
                        ) : null}

                        {/* Rider */}
                        {hasRider ? (
                            <View className="mt-5 border-t border-slate-100 pt-4">
                                <View className="flex-row items-center">
                                    <View className="h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-slate-100">
                                        {riderImage ? (
                                            <Image
                                                source={{ uri: riderImage }}
                                                className="h-10 w-10"
                                                resizeMode="cover"
                                            />
                                        ) : (
                                            <Text className="text-xs font-lufga text-slate-400">
                                                {(riderName?.[0] ?? 'R').toUpperCase()}
                                            </Text>
                                        )}
                                    </View>
                                    <View className="ml-2">
                                        <Text className="text-sm font-lufga-semibold text-slate-900">
                                            Rate your rider
                                        </Text>
                                        <Text className="text-xs font-lufga text-slate-500">
                                            {riderName || 'Delivery rider'}
                                        </Text>
                                    </View>
                                </View>
                                <View className="mt-3">
                                    <StarRating value={riderRating} onChange={setRiderRating} />
                                </View>
                                <TextInput
                                    value={riderComment}
                                    onChangeText={setRiderComment}
                                    placeholder="How was the delivery? (optional)"
                                    placeholderTextColor="#94a3b8"
                                    multiline
                                    className="mt-3 min-h-16 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-lufga text-slate-900"
                                    style={{ textAlignVertical: 'top' }}
                                />
                            </View>
                        ) : null}

                        <GradientPill
                            className="mt-5 h-12 rounded-full"
                            style={{ opacity: submitting ? 0.6 : 1 }}
                        >
                            <Pressable
                                className="flex-1 items-center justify-center"
                                onPress={handleSubmit}
                                disabled={submitting}
                            >
                                <Text className="text-base font-lufga-bold text-slate-950">
                                    {submitting ? 'Submitting…' : 'Submit Feedback'}
                                </Text>
                            </Pressable>
                        </GradientPill>

                        <Pressable
                            onPress={onClose}
                            className="mt-3 items-center py-1 active:opacity-70"
                        >
                            <Text className="text-sm font-lufga text-slate-400">Maybe later</Text>
                        </Pressable>
                    </ScrollView>
                </View>
            </View>
            )}
        </Modal>
    );
}

/** Shown after the review is sent. */
function ThankYou({ orderRating, riderRating, onDone }: { orderRating: number; riderRating: number; onDone: () => void }) {
    return (
        <Pressable className="flex-1 items-center justify-center bg-black/50 px-6" onPress={onDone}>
            <Pressable
                className="w-full max-w-md items-center rounded-3xl bg-white px-6 pb-6 pt-8"
                style={{ shadowColor: '#0f172a', shadowOpacity: 0.18, shadowRadius: 24, shadowOffset: { width: 0, height: 12 }, elevation: 12 }}
                onPress={(event) => event.stopPropagation()}
            >
                <View className="h-20 w-20 items-center justify-center rounded-full bg-emerald-50">
                    <View className="h-14 w-14 items-center justify-center rounded-full bg-emerald-500">
                        <CheckCircle2 size={30} color="#ffffff" />
                    </View>
                </View>
                <Text className="mt-5 text-center text-2xl font-lufga-bold text-slate-950">Thank you!</Text>
                <Text className="mt-2 text-center text-sm leading-5 font-lufga text-slate-500">
                    Your feedback has been submitted. It helps shops and riders serve you better.
                </Text>

                {orderRating || riderRating ? (
                    <View className="mt-5 w-full gap-2">
                        {orderRating ? <GivenStars label="Your order" value={orderRating} /> : null}
                        {riderRating ? <GivenStars label="Your rider" value={riderRating} /> : null}
                    </View>
                ) : null}

                <GradientPill className="mt-6 h-12 w-full rounded-full">
                    <Pressable className="flex-1 items-center justify-center active:opacity-80" onPress={onDone}>
                        <Text className="text-base font-lufga-bold text-slate-950">Done</Text>
                    </Pressable>
                </GradientPill>
            </Pressable>
        </Pressable>
    );
}

function GivenStars({ label, value }: { label: string; value: number }) {
    return (
        <View className="flex-row items-center justify-between rounded-2xl bg-slate-50 px-4 py-3">
            <Text className="text-sm font-lufga text-slate-600">{label}</Text>
            <View className="flex-row gap-0.5">
                {[1, 2, 3, 4, 5].map((n) => (
                    <Star key={n} size={16} color={n <= value ? '#EAB308' : '#CBD5E1'} fill={n <= value ? '#EAB308' : 'transparent'} />
                ))}
            </View>
        </View>
    );
}
