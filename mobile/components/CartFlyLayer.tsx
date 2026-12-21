import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Image, StyleSheet, View, type ViewInstance } from 'react-native';
import { ShoppingBag } from 'lucide-react-native';
import { finishFlight, getCartAnchor, registerFlyLayer, type CartFlight } from '@/lib/cartFly';

const DURATION = 750;
const STEPS = Array.from({ length: 13 }, (_, i) => i / 12);

type Flight = CartFlight & { size: number; toX: number; toY: number };

/** One product picture arcing from its card into the cart button. */
function FlyingProduct({ flight, onDone }: { flight: Flight; onDone: (id: number) => void }) {
    const progress = useRef(new Animated.Value(0)).current;
    const { size, toX, toY } = flight;
    const fromX = flight.x + flight.width / 2;
    const fromY = flight.y + flight.height / 2;
    // Highest point of the arc: a bit above wherever it starts or ends.
    const peakY = Math.min(fromY, toY) - 90;

    useEffect(() => {
        Animated.timing(progress, {
            toValue: 1,
            duration: DURATION,
            easing: Easing.bezier(0.45, 0.05, 0.6, 1),
            useNativeDriver: true,
        }).start(() => onDone(flight.id));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const curve = (a: number, control: number, b: number) =>
        progress.interpolate({
            inputRange: STEPS,
            outputRange: STEPS.map((t) => (1 - t) ** 2 * a + 2 * t * (1 - t) * control + t ** 2 * b - size / 2),
        });

    return (
        <Animated.View
            style={[
                styles.product,
                {
                    width: size,
                    height: size,
                    borderRadius: size / 2,
                    opacity: progress.interpolate({ inputRange: [0, 0.9, 1], outputRange: [1, 1, 0] }),
                    transform: [
                        { translateX: curve(fromX, (fromX + toX) / 2, toX) },
                        { translateY: curve(fromY, peakY, toY) },
                        { scale: progress.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0.85, 1, 0.22] }) },
                        { rotate: progress.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '25deg'] }) },
                    ],
                },
            ]}
        >
            {flight.source ? (
                <Image source={flight.source} style={styles.image} resizeMode="contain" />
            ) : (
                <ShoppingBag size={size * 0.45} color="#EAB308" />
            )}
        </Animated.View>
    );
}

/**
 * Draws products flying into the cart on top of every page. Mounted once, next
 * to the Router; `flyToCart` starts a flight.
 */
export function CartFlyLayer() {
    const layer = useRef<ViewInstance>(null);
    const [flights, setFlights] = useState<Flight[]>([]);

    useEffect(
        () =>
            registerFlyLayer((flight) => {
                // Both are measured in the window, so a status bar offset cancels out.
                layer.current?.measureInWindow(async (left, top, width, height) => {
                    if (await AccessibilityInfo.isReduceMotionEnabled().catch(() => false)) {
                        finishFlight();
                        return;
                    }
                    const anchor = getCartAnchor();
                    setFlights((list) => [
                        ...list,
                        {
                            ...flight,
                            x: flight.x - left,
                            y: flight.y - top,
                            size: Math.min(flight.width, flight.height, 120),
                            toX: width - anchor.right,
                            toY: height - anchor.bottom,
                        },
                    ]);
                });
            }),
        [],
    );

    const done = (id: number) => {
        setFlights((list) => list.filter((f) => f.id !== id));
        finishFlight();
    };

    return (
        <View ref={layer} collapsable={false} pointerEvents="none" style={styles.layer}>
            {flights.map((flight) => (
                <FlyingProduct key={flight.id} flight={flight} onDone={done} />
            ))}
        </View>
    );
}

const styles = StyleSheet.create({
    layer: { ...StyleSheet.absoluteFill as object, zIndex: 100, elevation: 100 },
    product: {
        position: 'absolute',
        left: 0,
        top: 0,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#FFFFFF',
        borderWidth: 2,
        borderColor: '#FCD34D',
        shadowColor: '#0f172a',
        shadowOpacity: 0.2,
        shadowRadius: 10,
        shadowOffset: { width: 0, height: 6 },
        elevation: 8,
    },
    image: { width: '74%', height: '74%' },
});
