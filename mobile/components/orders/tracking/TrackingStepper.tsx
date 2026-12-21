import { useEffect, useRef } from 'react';
import { Animated, Text, View } from 'react-native';
import { Check } from 'lucide-react-native';
import { ACCENT, ACCENT_DARK, STAGES } from './trackingConstants';

const NODE = 38;
const IDLE = '#E2E8F0';

/** Soft ring that keeps spreading from the current step. */
function Pulse() {
    const progress = useRef(new Animated.Value(0)).current;
    useEffect(() => {
        const loop = Animated.loop(
            Animated.timing(progress, { toValue: 1, duration: 1600, useNativeDriver: true }),
        );
        loop.start();
        return () => loop.stop();
    }, [progress]);

    return (
        <Animated.View
            pointerEvents="none"
            style={{
                position: 'absolute',
                width: NODE,
                height: NODE,
                borderRadius: NODE / 2,
                backgroundColor: ACCENT,
                opacity: progress.interpolate({ inputRange: [0, 1], outputRange: [0.45, 0] }),
                transform: [{ scale: progress.interpolate({ inputRange: [0, 1], outputRange: [1, 1.6] }) }],
            }}
        />
    );
}

type TrackingStepperProps = {
    currentStage: number;
    /** When each stage was reached, e.g. "9:12 PM"; empty if not known. */
    times: string[];
};

/** Condensed 4-stage delivery progress shown in the tracking bottom sheet. */
export function TrackingStepper({ currentStage, times }: TrackingStepperProps) {
    const last = STAGES.length - 1;

    return (
        <View className="mt-5 flex-row">
            {STAGES.map(({ key, label, Icon }, index) => {
                const delivered = currentStage === last;
                const done = index < currentStage || delivered;
                const active = index === currentStage && !delivered;
                const line = (reached: boolean, hidden: boolean) => (
                    <View
                        className="h-1 flex-1 rounded-full"
                        style={{ backgroundColor: hidden ? 'transparent' : reached ? ACCENT : IDLE }}
                    />
                );

                return (
                    <View key={key} className="flex-1 items-center">
                        <View className="w-full flex-row items-center">
                            {line(index <= currentStage, index === 0)}
                            <View className="mx-1 items-center justify-center" style={{ width: NODE, height: NODE }}>
                                {active ? <Pulse /> : null}
                                <View
                                    className="items-center justify-center rounded-full"
                                    style={{
                                        width: NODE,
                                        height: NODE,
                                        backgroundColor: active
                                            ? ACCENT_DARK
                                            : done
                                                ? index === last ? '#22C55E' : ACCENT
                                                : '#F1F5F9',
                                    }}
                                >
                                    {done ? (
                                        <Check size={18} color={index === last ? '#FFFFFF' : ACCENT_DARK} strokeWidth={3} />
                                    ) : (
                                        <Icon size={18} color={active ? '#FCD34D' : '#94A3B8'} strokeWidth={2.2} />
                                    )}
                                </View>
                            </View>
                            {line(index < currentStage, index === last)}
                        </View>

                        <Text
                            className={`mt-2 text-center text-[11px] ${active || done ? 'font-lufga-semibold text-slate-950' : 'font-lufga text-slate-400'}`}
                            numberOfLines={1}
                        >
                            {label}
                        </Text>
                        <Text className="mt-0.5 text-center text-[10px] font-lufga text-slate-400" numberOfLines={1}>
                            {times[index] || ' '}
                        </Text>
                    </View>
                );
            })}
        </View>
    );
}
