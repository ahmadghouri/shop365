import { useEffect, useRef } from 'react';
import { Animated, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';

const WIDTH = 50;
const HEIGHT = 62;

/**
 * Pin fixed to the middle of the location picker map. Its tip sits exactly on
 * the map's centre, the point that gets saved. It lifts while the map moves
 * and drops back when it stops.
 */
export function MapCenterPin({ moving }: { moving: boolean }) {
    const lift = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        Animated.spring(lift, {
            toValue: moving ? 1 : 0,
            useNativeDriver: true,
            speed: 24,
            bounciness: moving ? 0 : 10,
        }).start();
    }, [moving, lift]);

    return (
        <View pointerEvents="none" className="absolute inset-0 items-center justify-center">
            {/* Ground shadow and the exact spot */}
            <Animated.View
                style={{
                    position: 'absolute',
                    width: 20,
                    height: 9,
                    borderRadius: 10,
                    backgroundColor: 'rgba(15,23,42,0.35)',
                    transform: [{ scale: lift.interpolate({ inputRange: [0, 1], outputRange: [1, 0.6] }) }],
                }}
            />
            {/* Twice the pin's height, pin in the upper half: the tip lands on the centre */}
            <View style={{ height: HEIGHT * 2 }}>
                <Animated.View
                    style={{
                        transform: [{ translateY: lift.interpolate({ inputRange: [0, 1], outputRange: [0, -14] }) }],
                    }}
                >
                    <Svg width={WIDTH} height={HEIGHT} viewBox="0 0 50 62">
                        <Defs>
                            <LinearGradient id="pinBody" x1="0" y1="0" x2="0" y2="1">
                                <Stop offset="0" stopColor="#FDE047" />
                                <Stop offset="1" stopColor="#EAB308" />
                            </LinearGradient>
                        </Defs>
                        <Path
                            d="M25 2C12.3 2 2 12.1 2 24.6 2 41 25 61 25 61s23-20 23-36.4C48 12.1 37.7 2 25 2z"
                            fill="url(#pinBody)"
                            stroke="#0F2A52"
                            strokeWidth={3}
                            strokeLinejoin="round"
                        />
                        <Circle cx="25" cy="24.5" r="14.5" fill="#FFFFFF" />
                        {/* house: this is where the order goes */}
                        <Path
                            d="M15.8 24.6 25 16.4l9.2 8.2"
                            fill="none"
                            stroke="#0F2A52"
                            strokeWidth={3}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        />
                        <Path d="M18.6 25.6 25 20l6.4 5.6v6.2a1.4 1.4 0 0 1-1.4 1.4H20a1.4 1.4 0 0 1-1.4-1.4z" fill="#0F2A52" />
                        <Path d="M23 33.2v-4.4a2 2 0 0 1 4 0v4.4z" fill="#FACC15" />
                    </Svg>
                </Animated.View>
            </View>
        </View>
    );
}
