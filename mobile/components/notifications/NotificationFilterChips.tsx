import { Pressable, ScrollView, Text, View } from 'react-native';
import { GradientPill } from '@/components/reusable/GradientPill';
import type { Notification } from '@/lib/notificationStore';
import { NOTIF_FILTERS, filterNotifications, type NotifFilter } from './notificationFilters';

type Props = {
    notifications: Notification[];
    value: NotifFilter;
    onChange: (filter: NotifFilter) => void;
};

/** Horizontal tab pills under the header: All · Orders · Promotions · Services · Account */
export function NotificationFilterChips({ notifications, value, onChange }: Props) {
    return (
        <View className="pb-3">
            <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}
            >
                {NOTIF_FILTERS.map(({ key, label, Icon }) => {
                    const active = key === value;
                    const unread = filterNotifications(notifications, key).filter((n) => !n.read).length;

                    const content = (
                        <View className="h-full flex-row items-center px-4">
                            <Icon size={15} color={active ? '#171717' : '#64748b'} />
                            <Text
                                className={`ml-1.5 text-[13px] ${active ? 'font-lufga-bold text-slate-950' : 'font-lufga-semibold text-slate-600'}`}
                            >
                                {label}
                            </Text>
                            {unread > 0 && (
                                <View
                                    className={`ml-1.5 min-w-[18px] items-center rounded-full px-1.5 py-px ${active ? 'bg-slate-950' : 'bg-[#EAB308]'}`}
                                >
                                    <Text className={`text-[10px] font-lufga-bold ${active ? 'text-amber-300' : 'text-slate-950'}`}>
                                        {unread > 99 ? '99+' : unread}
                                    </Text>
                                </View>
                            )}
                        </View>
                    );

                    return (
                        <Pressable key={key} onPress={() => onChange(key)} className="active:opacity-80">
                            {active ? (
                                <GradientPill className="h-10 rounded-full">{content}</GradientPill>
                            ) : (
                                <View className="h-10 rounded-full border-[1.5px] border-white bg-white/60">{content}</View>
                            )}
                        </Pressable>
                    );
                })}
            </ScrollView>
        </View>
    );
}
