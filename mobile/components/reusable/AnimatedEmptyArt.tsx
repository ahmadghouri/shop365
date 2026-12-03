import { useEffect, useRef } from 'react';
import { Animated, Easing, View, useWindowDimensions } from 'react-native';
import { GradientPill } from './GradientPill';

type Props = {
    /** lucide-react-native icon component shown in the yellow core. */
    Icon: any;
    /** Change it to replay the pop-in (e.g. the active tab). */
    animKey?: string;
};

/** Endless loop of one 0→1 value. */
function useLoop(duration: number, easing: (t: number) => number) {
    const v = useRef(new Animated.Value(0)).current;
    useEffect(() => {
        const anim = Animated.loop(
            Animated.timing(v, { toValue: 1, duration, easing, useNativeDriver: true })
        );
        anim.start();
        return () => anim.stop();
        // easing is fixed per call site; don't restart the loop on re-render
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [v, duration]);
    return v;
}

/**
 * Animated empty-state illustration: breathing halo rings, a ping pulse,
 * orbiting dots and a floating yellow core whose icon gives a little wiggle.
 */
export function AnimatedEmptyArt({ Icon, animKey }: Props) {
    const { width } = useWindowDimensions();
    const isSmall = width < 380;
    const outer = isSmall ? 168 : 196;
    const middle = isSmall ? 120 : 140;
    const inner = isSmall ? 76 : 88;

    const breathe = useLoop(3200, Easing.inOut(Easing.ease));
    const ping = useLoop(2400, Easing.out(Easing.quad));
    const orbit = useLoop(14000, Easing.linear);
    const orbitRev = useLoop(20000, Easing.linear);
    const float = useLoop(3000, Easing.inOut(Easing.ease));
    const wiggle = useLoop(3000, Easing.linear);

    const enter = useRef(new Animated.Value(0)).current;
    useEffect(() => {
        enter.setValue(0);
        Animated.spring(enter, { toValue: 1, friction: 5, tension: 80, useNativeDriver: true }).start();
    }, [animKey, enter]);

    const swell = breathe.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 1.06, 1] });
    const swellLate = breathe.interpolate({ inputRange: [0, 0.6, 1], outputRange: [1.02, 1, 1.02] });
    const pingScale = ping.interpolate({ inputRange: [0, 0.8, 1], outputRange: [1, 2, 2] });
    const pingOpacity = ping.interpolate({ inputRange: [0, 0.8, 1], outputRange: [0.55, 0, 0] });
    const spin = orbit.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
    const spinRev = orbitRev.interpolate({ inputRange: [0, 1], outputRange: ['360deg', '0deg'] });
    const bob = float.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, -7, 0] });
    const tilt = wiggle.interpolate({
        inputRange: [0, 0.6, 0.68, 0.76, 0.84, 0.92, 1],
        outputRange: ['0deg', '0deg', '-12deg', '10deg', '-6deg', '3deg', '0deg'],
    });

    return (
        <Animated.View
            style={{
                width: outer,
                height: outer,
                opacity: enter,
                transform: [{ scale: enter.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1] }) }],
            }}
            className="items-center justify-center"
        >
            <Animated.View
                style={{ width: outer, height: outer, transform: [{ scale: swell }] }}
                className="absolute rounded-full border-[1.5px] border-white bg-white/40"
            />
            <Animated.View
                style={{ width: middle, height: middle, transform: [{ scale: swellLate }] }}
                className="absolute rounded-full bg-amber-100/80"
            />
            <Animated.View
                style={{ width: inner, height: inner, opacity: pingOpacity, transform: [{ scale: pingScale }] }}
                className="absolute rounded-full bg-[#FCD34D]"
            />

            <Animated.View
                pointerEvents="none"
                style={{ width: outer, height: outer, transform: [{ rotate: spin }] }}
                className="absolute"
            >
                <View className="absolute right-5 top-6 h-3 w-3 rounded-full bg-[#EAB308]" />
                <View className="absolute bottom-8 left-4 h-2 w-2 rounded-full bg-slate-900/70" />
            </Animated.View>
            <Animated.View
                pointerEvents="none"
                style={{ width: outer, height: outer, transform: [{ rotate: spinRev }] }}
                className="absolute"
            >
                <View className="absolute left-8 top-10 h-1.5 w-1.5 rounded-full bg-amber-400" />
                <View className="absolute bottom-5 right-10 h-2.5 w-2.5 rounded-full border-2 border-amber-300 bg-white" />
            </Animated.View>

            <Animated.View style={{ transform: [{ translateY: bob }] }}>
                <GradientPill style={{ width: inner, height: inner }} className="rounded-full">
                    <View className="flex-1 items-center justify-center">
                        <Animated.View style={{ transform: [{ rotate: tilt }] }}>
                            <Icon size={isSmall ? 32 : 38} color="#171717" strokeWidth={1.8} />
                        </Animated.View>
                    </View>
                </GradientPill>
            </Animated.View>
        </Animated.View>
    );
}
