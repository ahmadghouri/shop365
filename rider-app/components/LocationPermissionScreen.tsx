import { useState } from 'react';
import { ActivityIndicator, Linking, Platform, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import { Bike, Navigation, PackageSearch, Radio } from 'lucide-react-native';
import { AppBackground } from '@/components/AppBackground';
import { GradientPill } from '@/components/reusable/GradientPill';

export const LOCATION_ONBOARDED_KEY = 'rider_location_onboarded';

type Props = {
    onDone: () => void;
};

const BENEFITS = [
    { Icon: PackageSearch, title: 'Nearby orders', body: 'See delivery requests close to you' },
    { Icon: Navigation, title: 'Directions', body: 'Get the route to the shop and the customer' },
    { Icon: Radio, title: 'Live tracking', body: 'Customers see where their order is' },
];

/**
 * First-run screen that explains why the rider app needs location, then asks
 * for it in two steps: "while using the app", then "all the time" (needed to
 * keep sharing the rider's position with the screen off during a delivery).
 */
export function LocationPermissionScreen({ onDone }: Props) {
    const [step, setStep] = useState<'foreground' | 'background'>('foreground');
    const [loading, setLoading] = useState(false);

    const finish = async () => {
        try {
            await AsyncStorage.setItem(LOCATION_ONBOARDED_KEY, '1');
        } catch {}
        onDone();
    };

    const allowForeground = async () => {
        setLoading(true);
        try {
            const { granted } = await Location.requestForegroundPermissionsAsync();
            if (!granted) return finish();
            const bg = await Location.getBackgroundPermissionsAsync();
            if (bg.granted) return finish();
            setStep('background');
        } catch {
            finish();
        } finally {
            setLoading(false);
        }
    };

    const allowBackground = async () => {
        setLoading(true);
        try {
            const { granted, canAskAgain } = await Location.requestBackgroundPermissionsAsync();
            // Android may only allow changing this in Settings.
            if (!granted && !canAskAgain && Platform.OS === 'android') await Linking.openSettings();
        } catch {
            // ignore — tracking falls back to "while using the app"
        } finally {
            setLoading(false);
            finish();
        }
    };

    const isBackground = step === 'background';

    return (
        <AppBackground>
            <SafeAreaView className="flex-1">
                <View className="flex-1 justify-center px-6">
                    {/* Illustration */}
                    <View className="mb-8 items-center">
                        <View className="h-32 w-32 items-center justify-center rounded-full bg-amber-100/80">
                            <GradientPill className="h-24 w-24 rounded-full" colors={['#1F2B3D', '#2E3F5A']}>
                                <View className="flex-1 items-center justify-center">
                                    {isBackground ? (
                                        <Radio size={42} color="#FCD34D" />
                                    ) : (
                                        <Bike size={44} color="#FCD34D" />
                                    )}
                                </View>
                            </GradientPill>
                        </View>
                    </View>

                    {/* Text */}
                    <Text className="mb-3 text-center text-4xl font-medium text-app-dark">
                        {isBackground ? 'Allow all the time' : 'Allow Location Access'}
                    </Text>
                    <Text className="mb-8 text-center text-base font-light leading-6 text-app-muted">
                        {isBackground
                            ? 'During a delivery, Shop365 Rider keeps sharing your location with the customer, even when your screen is off. Choose "Allow all the time" on the next screen.'
                            : 'Shop365 Rider uses your location to find orders near you and guide you to every pickup and drop-off.'}
                    </Text>

                    {/* Why (first step only) */}
                    {!isBackground ? (
                        <View className="mb-10 rounded-3xl bg-white/60 px-4 py-2">
                            {BENEFITS.map(({ Icon, title, body }, idx) => (
                                <View
                                    key={title}
                                    className={`flex-row items-center py-3 ${idx < BENEFITS.length - 1 ? 'border-b border-slate-200/70' : ''}`}
                                >
                                    <View className="mr-3 h-10 w-10 items-center justify-center rounded-xl bg-amber-100">
                                        <Icon size={19} color="#b77900" />
                                    </View>
                                    <View className="flex-1">
                                        <Text className="text-[15px] font-semibold text-slate-900">{title}</Text>
                                        <Text className="mt-0.5 text-xs text-slate-500">{body}</Text>
                                    </View>
                                </View>
                            ))}
                        </View>
                    ) : (
                        <View className="mb-10 flex-row items-center rounded-2xl bg-white/60 px-4 py-3">
                            <Text className="flex-1 text-xs leading-5 text-slate-500">
                                A "Delivery in progress" notification shows while your location is being shared. It
                                stops when the delivery is done.
                            </Text>
                        </View>
                    )}

                    {/* Allow */}
                    <GradientPill className="mb-4 h-14 w-full rounded-full">
                        <Pressable
                            className="flex-1 items-center justify-center active:opacity-80"
                            onPress={isBackground ? allowBackground : allowForeground}
                            disabled={loading}
                        >
                            {loading ? (
                                <ActivityIndicator color="#111827" />
                            ) : (
                                <Text className="text-base font-medium text-slate-900">
                                    {isBackground ? 'Allow all the time' : 'Allow Location'}
                                </Text>
                            )}
                        </Pressable>
                    </GradientPill>

                    {/* Skip */}
                    <Pressable onPress={finish} className="items-center py-3" disabled={loading}>
                        <Text className="text-base font-light text-app-muted">
                            {isBackground ? 'Only while using the app' : 'Skip for now'}
                        </Text>
                    </Pressable>
                </View>
            </SafeAreaView>
        </AppBackground>
    );
}
