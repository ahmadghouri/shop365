import { Pressable, Text, View, useWindowDimensions } from "react-native";
import { Bell, MessagesSquare, ShoppingBag, Star, Tag, Truck, ShieldAlert } from "lucide-react-native";
import { GlassCard } from "@/components/reusable/GlassCard";
import { LottieIcon } from "@/components/reusable/LottieIcon";
import { isFoodShop } from "@/lib/shopType";
import { AppColors } from "@/components/reusable/colors";
import type { Notification } from "@/lib/notificationStore";

type NotifType = "order" | "promo" | "delivery" | "review" | "general" | "security" | "feedback";

const TYPE_META: Record<NotifType, { Icon: any; bg: string; color: string }> = {
  order: { Icon: ShoppingBag, bg: "#FEF9C3", color: "#B45309" },
  delivery: { Icon: Truck, bg: "#DBEAFE", color: "#1D4ED8" },
  promo: { Icon: Tag, bg: "#DCFCE7", color: "#15803D" },
  review: { Icon: Star, bg: "#FEE2E2", color: "#B91C1C" },
  general: { Icon: Bell, bg: "#F1F5F9", color: "#475569" },
  security: { Icon: ShieldAlert, bg: "#FEF2F2", color: "#DC2626" },
  feedback: { Icon: MessagesSquare, bg: "#EDE9FE", color: "#6D28D9" },
};

export type NotificationItemProps = {
  notif: Notification;
  onPress: (notif: Notification) => void;
};

export function NotificationItem({ notif, onPress }: NotificationItemProps) {
  const { width } = useWindowDimensions();
  const isSmall = width < 380;
  const { Icon, bg, color } = TYPE_META[notif.type as NotifType] ?? TYPE_META.general;
  const text = `${notif.title ?? ""} ${notif.body ?? ""}`.toLowerCase();
  const isFood = isFoodShop(notif.metadata?.business_type, notif.metadata?.business_name);

  // Invite rewards ("You earned Rs 100", "Welcome! Rs 100 off for you").
  const isReward = notif.reference_type === "voucher";
  const isMonthlyPackage = /monthly package/i.test(notif.title);
  const isNewLogin = notif.type === "security" && /login/i.test(notif.title);
  const isOrderCancelled = /order cancelled/i.test(notif.title);
  const isRiderToShop = /rider on the way to the shop/i.test(notif.title);
  const isFindingRider = /finding you a new rider/i.test(notif.title);
  const isRiderAssigned = /rider assigned/i.test(notif.title);
  const isRiderPickedUp =
    notif.type === "delivery" &&
    /picked.*rider|rider.*picked/i.test(notif.title);
  const isOrderPlaced = /order.*placed|placed.*order/i.test(notif.title);
  const isOrderConfirmed =
    /confirm/i.test(notif.title) && /order/i.test(notif.title);
  const isOrderDelivered =
    /deliver/i.test(notif.title) && /order/i.test(notif.title);
  const isOutForDelivery = /out.*for.*delivery|on.*its.*way/i.test(notif.title);
  const isPreparing = /prepar/.test(notif.title) || /prepar/.test(text);

  let lottieSource: any = null;
  let lottieSize = 44;
  if (isReward) {
    lottieSource = require("@/assets/lottiefilesicons/reward.json");
    lottieSize = 52;
  } else if (isMonthlyPackage) {
    lottieSource = require("@/assets/lottiefilesicons/monthly-package.json");
    lottieSize = 52;
  } else if (isNewLogin) {
    lottieSource = require("@/assets/lottiefilesicons/new-login.json");
    lottieSize = 52;
  } else if (isOrderCancelled) {
    lottieSource = require("@/assets/lottiefilesicons/order-cancelled.json");
    lottieSize = 52;
  } else if (isRiderToShop) {
    lottieSource = require("@/assets/lottiefilesicons/rider-to-shop.json");
    lottieSize = 52;
  } else if (isFindingRider) {
    lottieSource = require("@/assets/lottiefilesicons/finding-rider.json");
    lottieSize = 52;
  } else if (isRiderAssigned) {
    lottieSource = require("@/assets/lottiefilesicons/rider-assigned.json");
    lottieSize = 52;
  } else if (isRiderPickedUp) {
    lottieSource = require("@/assets/lottiefilesicons/rider-picked-up.json");
    lottieSize = 52;
  } else if (isOrderPlaced) {
    lottieSource = require("@/assets/lottiefilesicons/order-placed-cart.json");
    lottieSize = 52;
  } else if (isOrderConfirmed) {
    lottieSource = require("@/assets/lottiefilesicons/order-confirmed.json");
    lottieSize = 52;
  } else if (isOrderDelivered) {
    lottieSource = require("@/assets/lottiefilesicons/order-delivered.json");
    lottieSize = 52;
  } else if (isOutForDelivery) {
    lottieSource = require("@/assets/lottiefilesicons/scooter-delivery.json");
    lottieSize = 52;
  } else if (isPreparing) {
    lottieSource = isFood
      ? require("@/assets/lottiefilesicons/preparing-food.json")
      : require("@/assets/lottiefilesicons/preparing-grocery.json");
    lottieSize = 52;
  }

  return (
    <Pressable
      onPress={() => onPress(notif)}
      className="active:opacity-80 max-w-full"
    >
      <GlassCard
        variant="light"
        className={`rounded-2xl mb-3 w-full ${notif.read ? "opacity-70" : ""}`}
      >
        <View className={`flex-row items-start ${isSmall ? "px-3 py-3" : "px-4 py-4"}`}>
          {lottieSource ? (
            <View
              style={{
                width: isSmall ? 42 : 48,
                height: isSmall ? 42 : 48,
                marginRight: isSmall ? 10 : 12,
                marginTop: 2,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <LottieIcon source={lottieSource} size={isSmall ? lottieSize - 4 : lottieSize} />
            </View>
          ) : (
            <View
              style={{ backgroundColor: bg }}
              className={`items-center justify-center rounded-2xl mt-0.5 ${isSmall ? "h-10 w-10 mr-2.5" : "h-11 w-11 mr-3"
                }`}
            >
              <Icon size={isSmall ? 18 : 20} color={color} />
            </View>
          )}
          <View className="flex-1">
            <View className="flex-row items-center justify-between mb-0.5">
              <Text
                className="text-sm font-lufga-semibold text-slate-900 flex-1 mr-2"
                numberOfLines={1}
              >
                {notif.title}
              </Text>
              <Text
                className="text-xs shrink-0 font-lufga text-slate-400"
                numberOfLines={1}
              >
                {notif.time}
              </Text>
            </View>
            <Text
              className="text-xs font-lufga text-slate-500 leading-5"
              numberOfLines={2}
            >
              {notif.body}
            </Text>
          </View>
          {!notif.read && (
            <View
              style={{ backgroundColor: AppColors.yellow }}
              className="h-2 w-2 rounded-full ml-2 mt-2"
            />
          )}
        </View>
      </GlassCard>
    </Pressable>
  );
}
