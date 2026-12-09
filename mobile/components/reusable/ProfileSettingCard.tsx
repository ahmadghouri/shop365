import { Children, cloneElement, isValidElement, type ReactElement, type ReactNode } from 'react';
import { Pressable, Text, View, useWindowDimensions } from 'react-native';
import { ChevronRight } from 'lucide-react-native';
import { GlassCard } from './GlassCard';
import { GradientPill } from './GradientPill';

type ProfileSettingCardProps = {
    icon: ReactNode;
    label: string;
    onPress?: () => void;
    /** Set by ProfileSettingGroup: hides the divider under the last row. */
    isLast?: boolean;
};

/** One settings row: navy icon tile, label, chevron. Put rows inside a ProfileSettingGroup. */
export function ProfileSettingCard({ icon, label, onPress, isLast = false }: ProfileSettingCardProps) {
    const { width } = useWindowDimensions();
    const isSmallScreen = width < 380;
    const isTinyScreen = width < 340;

    const paddingY = isTinyScreen ? 'py-2.5' : 'py-3';
    const labelSize = isTinyScreen ? 'text-[13px]' : isSmallScreen ? 'text-[14px]' : 'text-[15px]';
    const tile = isTinyScreen ? 34 : 38;

    // Icons are passed in with their own colour; show them in yellow on the navy tile.
    const tinted = isValidElement(icon)
        ? cloneElement(icon as ReactElement<{ color?: string }>, { color: '#FCD34D' })
        : icon;

    return (
        <Pressable className="active:bg-slate-100/60" onPress={onPress}>
            <View className={`flex-row items-center px-3.5 ${paddingY} min-w-0`}>
                <GradientPill
                    colors={['#1F2B3D', '#2E3F5A']}
                    style={{ height: tile, width: tile }}
                    className="shrink-0 rounded-xl"
                >
                    <View className="h-full w-full items-center justify-center">{tinted}</View>
                </GradientPill>
                <Text
                    className={`ml-3 flex-1 ${labelSize} font-lufga-semibold text-slate-900`}
                    numberOfLines={1}
                    ellipsizeMode="tail"
                >
                    {label}
                </Text>
                <ChevronRight size={isTinyScreen ? 16 : 18} color="#94a3b8" />
            </View>
            {!isLast ? <View className="ml-[64px] mr-3.5 h-px bg-slate-200/70" /> : null}
        </Pressable>
    );
}

/** A white glass card that groups settings rows with thin dividers between them. */
export function ProfileSettingGroup({ children }: { children: ReactNode }) {
    const rows = Children.toArray(children).filter(isValidElement);
    return (
        <GlassCard variant="light" className="rounded-3xl">
            <View className="bg-white/60 py-1">
                {rows.map((row, idx) =>
                    cloneElement(row as ReactElement<{ isLast?: boolean }>, { isLast: idx === rows.length - 1 }),
                )}
            </View>
        </GlassCard>
    );
}
