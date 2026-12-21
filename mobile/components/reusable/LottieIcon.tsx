import { useEffect, useRef } from 'react';
import LottieView from 'lottie-react-native';

type Props = { source: any; size?: number; loop?: boolean };

/** Small looping Lottie illustration (notifications, order tracking). */
export function LottieIcon({ source, size = 44, loop = true }: Props) {
    const ref = useRef<any>(null);
    useEffect(() => {
        const t = setTimeout(() => {
            try {
                ref.current?.reset();
                ref.current?.play();
            } catch { }
        }, 16);
        return () => clearTimeout(t);
    }, [source]);
    return (
        <LottieView
            ref={ref}
            source={source}
            autoPlay={false}
            loop={loop}
            speed={1}
            renderMode="SOFTWARE"
            resizeMode="contain"
            style={{ width: size, height: size }}
        />
    );
}
