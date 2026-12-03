import { Bell, Briefcase, ShieldCheck, ShoppingBag, Tag } from 'lucide-react-native';
import type { Notification } from '@/lib/notificationStore';

export type NotifFilter = 'all' | 'orders' | 'promotions' | 'services' | 'account';

type FilterMeta = {
    key: NotifFilter;
    label: string;
    Icon: any;
    emptyTitle: string;
    emptyText: string;
};

export const NOTIF_FILTERS: FilterMeta[] = [
    {
        key: 'all',
        label: 'All',
        Icon: Bell,
        emptyTitle: "You're all caught up!",
        emptyText: 'New order updates, offers and alerts will show up here.',
    },
    {
        key: 'orders',
        label: 'Orders',
        Icon: ShoppingBag,
        emptyTitle: 'No order updates',
        emptyText: 'Place an order and we will keep you posted at every step.',
    },
    {
        key: 'promotions',
        label: 'Promotions',
        Icon: Tag,
        emptyTitle: 'No offers right now',
        emptyText: 'Deals and discounts from your favourite shops will appear here.',
    },
    {
        key: 'services',
        label: 'Services',
        Icon: Briefcase,
        emptyTitle: 'No service updates',
        emptyText: 'Updates about rider, driver and vendor applications show up here.',
    },
    {
        key: 'account',
        label: 'Account',
        Icon: ShieldCheck,
        emptyTitle: 'Nothing about your account',
        emptyText: 'Login alerts and account messages will appear here.',
    },
];

/** Which filter tab a notification belongs to. */
export function notifCategory(n: Pick<Notification, 'type' | 'reference_type'>): Exclude<NotifFilter, 'all'> {
    const t = String(n.type || '').toLowerCase();
    if (['order', 'delivery', 'review', 'rider_cancel'].includes(t) || n.reference_type === 'order') return 'orders';
    if (['promo', 'promotion', 'offer', 'discount'].includes(t)) return 'promotions';
    if (['rider_application', 'vendor', 'provider', 'driver', 'service'].includes(t) || n.reference_type === 'rider_application') {
        return 'services';
    }
    return 'account';
}

export function filterNotifications<T extends Pick<Notification, 'type' | 'reference_type'>>(list: T[], filter: NotifFilter): T[] {
    return filter === 'all' ? list : list.filter((n) => notifCategory(n) === filter);
}
