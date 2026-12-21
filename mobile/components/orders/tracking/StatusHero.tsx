import { Text, View } from 'react-native';
import { Clock } from 'lucide-react-native';
import { LottieIcon } from '@/components/reusable/LottieIcon';
import { statusArt } from './trackingConstants';

type StatusHeroProps = {
    status: string;
    isFood: boolean;
    title: string;
    subtitle: string;
    /** e.g. "Arrives around 9:59 PM". Hidden when empty. */
    timeLabel?: string;
    compact?: boolean;
};

/** Top of the tracking sheet: animated picture of the current step, headline and time. */
export function StatusHero({ status, isFood, title, subtitle, timeLabel, compact }: StatusHeroProps) {
    const cancelled = status === 'cancelled';
    const tile = compact ? 76 : 92;

    return (
        <View className="flex-row items-center">
            <View
                className={`items-center justify-center overflow-hidden rounded-[28px] ${cancelled ? 'bg-red-50' : 'bg-amber-50'}`}
                style={{ width: tile, height: tile }}
            >
                <LottieIcon source={statusArt(status, isFood)} size={tile - 14} />
            </View>

            <View className="ml-4 flex-1 min-w-0">
                <Text
                    className={`font-lufga-bold text-slate-950 ${compact ? 'text-lg' : 'text-xl'}`}
                    numberOfLines={2}
                >
                    {title}
                </Text>
                <Text className="mt-0.5 text-[13px] leading-[18px] font-lufga text-slate-500" numberOfLines={2}>
                    {subtitle}
                </Text>
                {timeLabel ? (
                    <View className="mt-2 flex-row items-center self-start rounded-full bg-slate-950 px-3 py-1.5">
                        <Clock size={13} color="#FCD34D" />
                        <Text className="ml-1.5 text-xs font-lufga-semibold text-white" numberOfLines={1}>
                            {timeLabel}
                        </Text>
                    </View>
                ) : null}
            </View>
        </View>
    );
}
