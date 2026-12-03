import { View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { cn } from '@/lib/utils';

type DarkCardProps = React.ComponentProps<typeof View> & { className?: string };

/**
 * Dark shop card — same colours as the web shop page banner:
 * #1D1D1D with a soft amber glow towards the bottom-right corner.
 * Border radius / margins come from className, like GlassCard.
 */
export function DarkCard({ className, style, children, ...props }: DarkCardProps) {
    return (
        <View className={cn('overflow-hidden', className)} style={[{ backgroundColor: '#1D1D1D' }, style]} {...props}>
            <LinearGradient
                colors={['#1D1D1D', '#1D1D1D', '#3B3220']}
                locations={[0, 0.55, 1]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
            >
                {children}
            </LinearGradient>
        </View>
    );
}
