import { useState, type ReactNode } from 'react';
import {
    ActivityIndicator,
    Alert,
    Image,
    KeyboardAvoidingView,
    Modal,
    Platform,
    Pressable,
    RefreshControl,
    ScrollView,
    Text,
    TextInput,
    View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useKeyboardHeight } from '@/lib/useKeyboardHeight';
import * as ImagePicker from 'expo-image-picker';
import Constants from 'expo-constants';
import {
    BadgeCheck,
    Bike,
    Calendar,
    Camera,
    Car,
    ChevronRight,
    CreditCard,
    Eye,
    EyeOff,
    HelpCircle,
    KeyRound,
    LogOut,
    Package,
    Phone,
    Star,
    Store,
    X,
} from 'lucide-react-native';
import { GlassCard } from '@/components/reusable/GlassCard';
import { GradientPill } from '@/components/reusable/GradientPill';
import { BOTTOM_NAV_SPACE } from '@/components/reusable/BottomNav';
import { useAuthStore } from '@/lib/authStore';
import { useChangePassword, useRiderProfile, useUpdatePhoto } from '@/lib/riderProfile';

/** Brand navy (same as the app icon). */
const NAVY: [string, string] = ['#1F2B3D', '#2E3F5A'];

const maskCnic = (cnic?: string) => {
    if (!cnic) return '—';
    const d = cnic.replace(/\D/g, '');
    if (d.length !== 13) return cnic;
    return `${d.slice(0, 5)}-•••••${d.slice(10, 12)}-${d.slice(12)}`;
};

const memberSince = (iso?: string) =>
    iso ? new Date(iso).toLocaleDateString([], { month: 'short', year: 'numeric' }) : '—';

/** Rider's profile: identity, stats, vehicle, reviews, password and logout. */
export function RiderProfilePage() {
    const storedRider = useAuthStore((s) => s.rider);
    const logout = useAuthStore((s) => s.logout);
    const profile = useRiderProfile();
    const updatePhoto = useUpdatePhoto();
    const [showPassword, setShowPassword] = useState(false);

    const p = profile.data;
    const name = p?.name || storedRider?.name || 'Rider';
    const image = p?.image || storedRider?.image;
    const VehicleIcon = p?.vehicle_type === 'car' ? Car : Bike;

    const pickPhoto = async () => {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) {
            Alert.alert('Permission needed', 'Allow photo access to change your picture.');
            return;
        }
        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            allowsEditing: true,
            aspect: [1, 1],
            quality: 0.6,
        });
        if (result.canceled || !result.assets?.length) return;
        updatePhoto.mutate(result.assets[0].uri, {
            onError: (err: any) =>
                Alert.alert('Could not update photo', err?.response?.data?.message || 'Please try again.'),
        });
    };

    const confirmLogout = () =>
        Alert.alert('Log out?', 'You will need your phone number and password to log in again.', [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Log out', style: 'destructive', onPress: () => logout() },
        ]);

    return (
        <>
            <ScrollView
                className="flex-1"
                contentContainerStyle={{ paddingBottom: BOTTOM_NAV_SPACE }}
                showsVerticalScrollIndicator={false}
                refreshControl={
                    <RefreshControl
                        refreshing={profile.isRefetching}
                        onRefresh={() => {
                            profile.refetch();
                        }}
                        tintColor="#EAB308"
                        colors={['#EAB308']}
                    />
                }
            >
                {/* Header card */}
                <View className="px-5 pt-3">
                    <Text className="text-2xl font-bold text-slate-950">Profile</Text>
                </View>
                <View className="mx-5 mt-3">
                    <GradientPill className="rounded-[28px]" colors={NAVY}>
                        <View className="absolute -right-12 -top-14 h-44 w-44 rounded-full bg-amber-400/20" />
                        <View className="absolute -bottom-16 -left-10 h-36 w-36 rounded-full bg-amber-400/10" />
                        <View className="items-center px-5 pb-5 pt-6">
                            <View>
                                <View className="h-24 w-24 items-center justify-center overflow-hidden rounded-full border-[3px] border-[#EAB308] bg-slate-800">
                                    {image ? (
                                        <Image source={{ uri: image }} className="h-full w-full" resizeMode="cover" />
                                    ) : (
                                        <Text className="text-4xl font-bold text-[#FCD34D]">{name[0]?.toUpperCase()}</Text>
                                    )}
                                    {updatePhoto.isPending ? (
                                        <View className="absolute inset-0 items-center justify-center bg-black/40">
                                            <ActivityIndicator color="#fff" />
                                        </View>
                                    ) : null}
                                </View>
                                <Pressable
                                    onPress={pickPhoto}
                                    disabled={updatePhoto.isPending}
                                    accessibilityLabel="Change photo"
                                    className="absolute bottom-0 right-0 h-9 w-9 items-center justify-center rounded-full border-2 border-[#1F2B3D] bg-[#EAB308] active:opacity-80"
                                >
                                    <Camera size={16} color="#1F2B3D" />
                                </Pressable>
                            </View>

                            <View className="mt-3 flex-row items-center">
                                <Text className="text-2xl font-bold text-white" numberOfLines={1}>
                                    {name}
                                </Text>
                                {p?.status === 'active' ? (
                                    <BadgeCheck size={20} color="#FCD34D" style={{ marginLeft: 6 }} />
                                ) : null}
                            </View>
                            <Text className="mt-0.5 text-sm text-slate-300">{p?.phone_no || storedRider?.phone_no}</Text>

                            {p ? (
                                <View className="mt-3 flex-row items-center rounded-full bg-white/10 px-3 py-1.5">
                                    {p.rider_type === 'restaurant' ? (
                                        <Store size={14} color="#FCD34D" />
                                    ) : (
                                        <Bike size={14} color="#FCD34D" />
                                    )}
                                    <Text className="ml-1.5 text-xs font-semibold text-slate-100">
                                        {p.rider_type === 'restaurant'
                                            ? `Rider · ${p.business?.name || 'Restaurant'}`
                                            : 'Platform rider'}
                                    </Text>
                                </View>
                            ) : null}

                            {/* Stats */}
                            <View className="mt-5 w-full flex-row rounded-2xl bg-white/10 py-3">
                                <Stat
                                    icon={<Package size={15} color="#FCD34D" />}
                                    value={p ? `${p.stats.deliveries}` : '—'}
                                    label="Deliveries"
                                />
                                <View className="my-1 w-px bg-white/15" />
                                <Stat
                                    icon={<Star size={15} color="#FCD34D" fill="#FCD34D" />}
                                    value={p ? (p.stats.reviews ? p.stats.rating.toFixed(1) : 'New') : '—'}
                                    label={
                                        p?.stats.reviews
                                            ? `${p.stats.reviews} review${p.stats.reviews === 1 ? '' : 's'}`
                                            : 'Rating'
                                    }
                                />
                                <View className="my-1 w-px bg-white/15" />
                                <Stat
                                    icon={<Calendar size={15} color="#FCD34D" />}
                                    value={memberSince(p?.stats.member_since)}
                                    label="Rider since"
                                />
                            </View>
                        </View>
                    </GradientPill>
                </View>

                {profile.isLoading ? <ActivityIndicator className="mt-8" color="#EAB308" /> : null}

                {/* Vehicle & documents */}
                {p ? (
                    <>
                        <SectionTitle>Vehicle & documents</SectionTitle>
                        <GlassCard className="mx-5 rounded-[24px] p-0">
                            <InfoRow
                                icon={<VehicleIcon size={17} color="#FCD34D" />}
                                label="Vehicle"
                                value={`${p.vehicle_type === 'car' ? 'Car' : 'Bike'}${p.vehicle_no ? ` · ${p.vehicle_no}` : ''}`}
                            />
                            <InfoRow icon={<CreditCard size={17} color="#FCD34D" />} label="CNIC" value={maskCnic(p.cnic)} divider />
                            {p.license_no ? (
                                <InfoRow icon={<BadgeCheck size={17} color="#FCD34D" />} label="License" value={p.license_no} divider />
                            ) : null}
                            <InfoRow icon={<Phone size={17} color="#FCD34D" />} label="Phone" value={p.phone_no} divider />
                        </GlassCard>
                        <Text className="mx-6 mt-2 text-xs text-slate-500">
                            To change these details, contact {p.rider_type === 'restaurant' ? 'your restaurant' : 'the admin'}.
                        </Text>

                        {/* Reviews */}
                        {p.recent_reviews.length ? (
                            <>
                                <SectionTitle>What customers say</SectionTitle>
                                {p.recent_reviews.map((r) => (
                                    <GlassCard key={r._id} className="mx-5 mb-2.5 rounded-[22px] p-4">
                                        <View className="flex-row items-center">
                                            <View className="h-9 w-9 items-center justify-center rounded-full bg-amber-100">
                                                <Text className="text-sm font-bold text-[#b77900]">
                                                    {(r.customer?.[0] || 'C').toUpperCase()}
                                                </Text>
                                            </View>
                                            <Text className="ml-2.5 flex-1 text-sm font-semibold text-slate-900" numberOfLines={1}>
                                                {r.customer}
                                            </Text>
                                            <View className="flex-row">
                                                {[1, 2, 3, 4, 5].map((n) => (
                                                    <Star
                                                        key={n}
                                                        size={13}
                                                        color="#EAB308"
                                                        fill={n <= r.rating ? '#EAB308' : 'transparent'}
                                                    />
                                                ))}
                                            </View>
                                        </View>
                                        {r.comments ? <Text className="mt-1 text-sm text-slate-600">{r.comments}</Text> : null}
                                        <Text className="mt-1 text-[11px] text-slate-400">
                                            {new Date(r.createdAt).toLocaleDateString([], { day: 'numeric', month: 'short' })}
                                        </Text>
                                    </GlassCard>
                                ))}
                            </>
                        ) : null}
                    </>
                ) : null}

                {/* Account */}
                <SectionTitle>Account</SectionTitle>
                <GlassCard className="mx-5 rounded-[24px] p-0">
                    <MenuRow icon={<KeyRound size={17} color="#FCD34D" />} label="Change password" onPress={() => setShowPassword(true)} />
                    <MenuRow
                        icon={<HelpCircle size={17} color="#FCD34D" />}
                        label="Help & support"
                        onPress={() =>
                            Alert.alert(
                                'Help & support',
                                p?.rider_type === 'restaurant'
                                    ? `For help with deliveries or your account, contact ${p.business?.name || 'your restaurant'}.`
                                    : 'For help with deliveries or your account, contact the Shop365 admin.'
                            )
                        }
                        divider
                    />
                </GlassCard>

                <GlassCard className="mx-5 mt-4 rounded-[24px] p-0">
                    <Pressable onPress={confirmLogout} className="flex-row items-center px-4 py-3.5 active:bg-red-50">
                        <View className="h-9 w-9 items-center justify-center rounded-xl bg-red-500">
                            <LogOut size={17} color="#ffffff" />
                        </View>
                        <View className="ml-3 flex-1">
                            <Text className="text-sm font-bold text-red-600">Log out</Text>
                            <Text className="text-[11px] text-slate-400">Sign out of Shop365 Rider</Text>
                        </View>
                        <View className="h-7 w-7 items-center justify-center rounded-full bg-red-50">
                            <ChevronRight size={15} color="#ef4444" />
                        </View>
                    </Pressable>
                </GlassCard>

                <Text className="mt-4 text-center text-[11px] text-slate-400">
                    Rider App v{Constants.expoConfig?.version || '1.0.0'}
                </Text>
            </ScrollView>

            <ChangePasswordSheet visible={showPassword} onClose={() => setShowPassword(false)} />
        </>
    );
}

/* ---------------- pieces ---------------- */

function SectionTitle({ children }: { children: ReactNode }) {
    return (
        <View className="mx-5 mb-2.5 mt-6 flex-row items-center">
            <View className="mr-2 h-4 w-1.5 rounded-full bg-[#EAB308]" />
            <Text className="text-sm font-bold text-slate-900">{children}</Text>
        </View>
    );
}

function Stat({ icon, value, label }: { icon: ReactNode; value: string; label: string }) {
    return (
        <View className="flex-1 items-center px-1">
            <View className="h-7 w-7 items-center justify-center rounded-lg bg-white/10">{icon}</View>
            <Text className="mt-1.5 text-base font-bold text-white" numberOfLines={1} adjustsFontSizeToFit>
                {value}
            </Text>
            <Text className="text-[11px] text-slate-300" numberOfLines={1}>
                {label}
            </Text>
        </View>
    );
}

/** Navy tile with the icon in yellow (icons are passed in with their own colour). */
function IconTile({ icon }: { icon: ReactNode }) {
    return (
        <GradientPill className="h-9 w-9 rounded-xl" colors={NAVY}>
            <View className="flex-1 items-center justify-center">{icon}</View>
        </GradientPill>
    );
}

function InfoRow({ icon, label, value, divider }: { icon: ReactNode; label: string; value: string; divider?: boolean }) {
    return (
        <View className={`flex-row items-center px-4 py-3.5 ${divider ? 'border-t border-slate-200/70' : ''}`}>
            <IconTile icon={icon} />
            <Text className="ml-3 flex-1 text-sm text-slate-500">{label}</Text>
            <Text className="text-sm font-semibold text-slate-900">{value}</Text>
        </View>
    );
}

function MenuRow({ icon, label, onPress, divider }: { icon: ReactNode; label: string; onPress: () => void; divider?: boolean }) {
    return (
        <Pressable
            onPress={onPress}
            className={`flex-row items-center px-4 py-3.5 active:bg-slate-100/60 ${divider ? 'border-t border-slate-200/70' : ''}`}
        >
            <IconTile icon={icon} />
            <Text className="ml-3 flex-1 text-sm font-semibold text-slate-900">{label}</Text>
            <ChevronRight size={18} color="#94a3b8" />
        </Pressable>
    );
}

function ChangePasswordSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
    const insets = useSafeAreaInsets();
    const keyboard = useKeyboardHeight();
    const change = useChangePassword();
    const [current, setCurrent] = useState('');
    const [next, setNext] = useState('');
    const [confirm, setConfirm] = useState('');
    const [show, setShow] = useState(false);
    const [error, setError] = useState('');

    const reset = () => {
        setCurrent('');
        setNext('');
        setConfirm('');
        setError('');
        setShow(false);
        change.reset();
    };
    const close = () => {
        reset();
        onClose();
    };

    const submit = () => {
        setError('');
        if (!current) return setError('Enter your current password.');
        if (next.length < 6) return setError('New password must be at least 6 characters.');
        if (next !== confirm) return setError("New passwords don't match.");
        change.mutate(
            { current_password: current, new_password: next },
            {
                onSuccess: () => {
                    close();
                    Alert.alert('Password changed', 'Use your new password next time you log in.');
                },
                onError: (err: any) => setError(err?.response?.data?.message || 'Could not change password.'),
            }
        );
    };

    const field = (value: string, onChange: (t: string) => void, placeholder: string) => (
        <TextInput
            value={value}
            onChangeText={(t) => {
                onChange(t);
                setError('');
            }}
            placeholder={placeholder}
            placeholderTextColor="#94a3b8"
            secureTextEntry={!show}
            autoCapitalize="none"
            className="mt-3 h-12 rounded-2xl border border-slate-200 bg-slate-50 px-4 text-base text-slate-900"
        />
    );

    return (
        <Modal visible={visible} transparent animationType="slide" onRequestClose={close} statusBarTranslucent navigationBarTranslucent>
            <KeyboardAvoidingView className="flex-1" enabled={false}>
                <Pressable className="flex-1 bg-black/40" onPress={change.isPending ? undefined : close} />
                <View className="rounded-t-[32px] bg-white px-5 pt-3" style={{ paddingBottom: keyboard ? keyboard + 16 : insets.bottom + 20 }}>
                    <View className="mb-4 items-center">
                        <View className="h-1.5 w-12 rounded-full bg-slate-200" />
                    </View>
                    <View className="flex-row items-center">
                        <View className="h-11 w-11 items-center justify-center rounded-full bg-amber-50">
                            <KeyRound size={20} color="#b77900" />
                        </View>
                        <View className="ml-3 flex-1">
                            <Text className="text-lg font-bold text-slate-950">Change password</Text>
                            <Text className="text-xs text-slate-500">At least 6 characters</Text>
                        </View>
                        <Pressable onPress={() => setShow((v) => !v)} className="mr-2 h-9 w-9 items-center justify-center rounded-full bg-slate-100">
                            {show ? <EyeOff size={16} color="#334155" /> : <Eye size={16} color="#334155" />}
                        </Pressable>
                        <Pressable onPress={close} className="h-9 w-9 items-center justify-center rounded-full bg-slate-100">
                            <X size={16} color="#334155" />
                        </Pressable>
                    </View>

                    {field(current, setCurrent, 'Current password')}
                    {field(next, setNext, 'New password')}
                    {field(confirm, setConfirm, 'Confirm new password')}

                    {error ? <Text className="mt-2 text-sm text-red-600">{error}</Text> : null}

                    <Pressable onPress={submit} disabled={change.isPending} className="mt-5 active:opacity-80">
                        <GradientPill className="h-12 rounded-full">
                            <View className="flex-1 items-center justify-center">
                                {change.isPending ? (
                                    <ActivityIndicator color="#111827" />
                                ) : (
                                    <Text className="text-base font-bold text-slate-950">Update password</Text>
                                )}
                            </View>
                        </GradientPill>
                    </Pressable>
                </View>
            </KeyboardAvoidingView>
        </Modal>
    );
}
