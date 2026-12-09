import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Animated, PanResponder, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { ChevronsRight } from 'lucide-react-native';

type SwipeButtonProps = {
    label: string;
    /** Called once the knob is dragged to the end. */
    onComplete: () => void;
    /** While true the knob stays at the end with a spinner; it slides back when this turns false. */
    busy?: boolean;
    disabled?: boolean;
    /** 'success' (green) for the final step, e.g. Mark Delivered. */
    tone?: 'primary' | 'success';
};

const HEIGHT = 56;
const PAD = 4;
const KNOB = HEIGHT - PAD * 2;
/** How far (0–1) the knob must travel before it counts as a swipe. */
const THRESHOLD = 0.8;

const FILL = {
    primary: ['#FCD34D', '#EAB308'] as const,
    success: ['#34D399', '#10B981'] as const,
};

/**
 * Swipe-to-confirm button (like delivery apps): drag the knob to the right to
 * trigger the action, so a stray tap can't mark an order delivered.
 */
export function SwipeButton({ label, onComplete, busy = false, disabled = false, tone = 'primary' }: SwipeButtonProps) {
    const [width, setWidth] = useState(0);
    const x = useRef(new Animated.Value(0)).current;
    const max = Math.max(0, width - KNOB - PAD * 2);

    // PanResponder is created once; read the latest values through refs.
    const maxRef = useRef(max);
    const lockedRef = useRef(disabled || busy);
    const onCompleteRef = useRef(onComplete);
    const completed = useRef(false);
    maxRef.current = max;
    lockedRef.current = disabled || busy;
    onCompleteRef.current = onComplete;

    const reset = () => {
        completed.current = false;
        Animated.spring(x, { toValue: 0, useNativeDriver: false, bounciness: 6 }).start();
    };

    const pan = useMemo(
        () =>
            PanResponder.create({
                onStartShouldSetPanResponder: () => !lockedRef.current && !completed.current,
                onMoveShouldSetPanResponder: (_, g) =>
                    !lockedRef.current && !completed.current && Math.abs(g.dx) > Math.abs(g.dy),
                // Don't let a parent ScrollView steal the drag halfway.
                onPanResponderTerminationRequest: () => false,
                onPanResponderMove: (_, g) => x.setValue(Math.min(Math.max(g.dx, 0), maxRef.current)),
                onPanResponderRelease: (_, g) => {
                    const m = maxRef.current;
                    if (m > 0 && g.dx >= m * THRESHOLD) {
                        completed.current = true;
                        Animated.timing(x, { toValue: m, duration: 120, useNativeDriver: false }).start(() =>
                            onCompleteRef.current(),
                        );
                    } else {
                        Animated.spring(x, { toValue: 0, useNativeDriver: false, bounciness: 8 }).start();
                    }
                },
                onPanResponderTerminate: () => {
                    if (!completed.current) {
                        Animated.spring(x, { toValue: 0, useNativeDriver: false }).start();
                    }
                },
            }),
        [x],
    );

    // When the action finishes (or the step changes), slide back for the next step.
    useEffect(() => {
        if (!busy && completed.current) reset();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [busy]);
    useEffect(() => {
        completed.current = false;
        x.setValue(0);
    }, [label, x]);

    const fillWidth = Animated.add(x, KNOB + PAD * 2);
    const labelOpacity = x.interpolate({ inputRange: [0, Math.max(1, max * 0.6)], outputRange: [1, 0], extrapolate: 'clamp' });
    const showSpinner = busy && completed.current;

    return (
        <View
            onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
            style={{ height: HEIGHT, opacity: disabled ? 0.5 : 1 }}
            className="w-full justify-center overflow-hidden rounded-full border-[1.5px] border-white bg-white/80"
        >
            {/* Filled part behind the knob */}
            <Animated.View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: fillWidth }}>
                <LinearGradient
                    colors={FILL[tone]}
                    start={{ x: 0, y: 0.5 }}
                    end={{ x: 1, y: 0.5 }}
                    style={{ flex: 1, borderRadius: HEIGHT / 2 }}
                />
            </Animated.View>

            {/* Label */}
            <Animated.View pointerEvents="none" style={{ opacity: showSpinner ? 1 : labelOpacity, paddingLeft: KNOB }} className="items-center">
                <Text className="text-[15px] font-bold text-slate-900">
                    {showSpinner ? 'Please wait…' : label}
                </Text>
                {!showSpinner ? <Text className="text-[11px] text-slate-500">Swipe to confirm</Text> : null}
            </Animated.View>

            {/* Knob */}
            <Animated.View
                {...pan.panHandlers}
                style={{
                    position: 'absolute',
                    left: PAD,
                    width: KNOB,
                    height: KNOB,
                    borderRadius: KNOB / 2,
                    transform: [{ translateX: x }],
                    shadowColor: '#0f172a',
                    shadowOpacity: 0.25,
                    shadowRadius: 6,
                    shadowOffset: { width: 0, height: 3 },
                    elevation: 4,
                }}
                className="items-center justify-center bg-[#1F2B3D]"
                accessibilityRole="adjustable"
                accessibilityLabel={`${label}. Swipe right to confirm`}
            >
                {showSpinner ? <ActivityIndicator color="#FCD34D" /> : <ChevronsRight size={24} color="#FCD34D" />}
            </Animated.View>
        </View>
    );
}
