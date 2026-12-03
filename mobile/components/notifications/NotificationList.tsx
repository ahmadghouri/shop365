import { ActivityIndicator, Text, View } from "react-native";
import { AppColors } from "@/components/reusable/colors";
import { NotificationItem } from "@/components/notifications/NotificationItem";
import { NotificationEmptyState } from "@/components/notifications/NotificationEmptyState";
import type { NotifFilter } from "@/components/notifications/notificationFilters";
import type { Notification } from "@/lib/notificationStore";

export type NotificationListProps = {
  notifications: Notification[];
  loading: boolean;
  onItemPress: (notif: Notification) => void;
  /** Active tab, so the empty screen can say the right thing. */
  filter?: NotifFilter;
  onRefresh?: () => void;
  onShowAll?: () => void;
};

export function NotificationList({
  notifications,
  loading,
  onItemPress,
  filter = "all",
  onRefresh,
  onShowAll,
}: NotificationListProps) {
  const unread = notifications.filter((n) => !n.read);
  const read = notifications.filter((n) => n.read);

  if (notifications.length === 0 && !loading) {
    return <NotificationEmptyState filter={filter} onRefresh={onRefresh} onShowAll={onShowAll} />;
  }

  return (
    <>
      {unread.length > 0 && (
        <>
          <Text className="text-xs font-lufga-semibold uppercase tracking-widest text-slate-400 mb-3">
            New
          </Text>
          {unread.map((n) => (
            <NotificationItem key={n.id} notif={n} onPress={onItemPress} />
          ))}
        </>
      )}
      {read.length > 0 && (
        <>
          <Text className="text-xs font-lufga-semibold uppercase tracking-widest text-slate-400 mb-3 mt-2">
            Earlier
          </Text>
          {read.map((n) => (
            <NotificationItem key={n.id} notif={n} onPress={onItemPress} />
          ))}
        </>
      )}
      {loading && (
        <View className="items-center py-4">
          <ActivityIndicator color={AppColors.yellow} />
        </View>
      )}
      <View className="h-28" />
    </>
  );
}
