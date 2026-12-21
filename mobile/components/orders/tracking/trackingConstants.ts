import { Bike, Check, CookingPot, ReceiptText } from 'lucide-react-native';

// Brand accent used across the app (see tailwind `app.yellow`). The dark tone
// pairs with it for text/icons that sit on top of the accent.
export const ACCENT = '#EAB308';
export const ACCENT_DARK = '#111827';

// The bottom-sheet stepper is a condensed 4-stage view of the full timeline.
export const STAGES = [
    { key: 'placed', label: 'Placed', Icon: ReceiptText },
    { key: 'preparing', label: 'Preparing', Icon: CookingPot },
    { key: 'on_the_way', label: 'On the way', Icon: Bike },
    { key: 'delivered', label: 'Delivered', Icon: Check },
];

// Map the detailed timeline step (0..6) onto the 4 condensed stages.
export function timelineStepToStage(step: number): number {
    if (step >= 6) return 3; // delivered
    if (step >= 3) return 2; // picked up / out for delivery
    if (step >= 2) return 1; // preparing
    return 0; // placed / confirmed
}

export function formatTime(value?: string | null) {
    if (!value) return '';
    const at = new Date(value);
    if (Number.isNaN(at.getTime())) return '';
    return at.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

/** Animated picture for each order status (same set as the notifications). */
export function statusArt(status: string, isFood: boolean) {
    switch (status) {
        case 'confirmed':
            return require('@/assets/lottiefilesicons/order-confirmed.json');
        case 'preparing':
        case 'processing':
            return isFood
                ? require('@/assets/lottiefilesicons/preparing-food.json')
                : require('@/assets/lottiefilesicons/preparing-grocery.json');
        case 'picked_up':
        case 'shipped':
            return require('@/assets/lottiefilesicons/rider-picked-up.json');
        case 'out_for_delivery':
            return require('@/assets/lottiefilesicons/scooter-delivery.json');
        case 'delivered':
            return require('@/assets/lottiefilesicons/order-delivered.json');
        case 'cancelled':
            return require('@/assets/lottiefilesicons/order-cancelled.json');
        default:
            return require('@/assets/lottiefilesicons/order-placed-cart.json');
    }
}

/** Headline + one line of explanation for each order status. */
export function statusCopy(status: string, isFood: boolean): { title: string; subtitle: string } {
    switch (status) {
        case 'confirmed':
            return { title: 'Order confirmed', subtitle: 'The shop has accepted your order.' };
        case 'preparing':
        case 'processing':
            return isFood
                ? { title: 'Cooking your order', subtitle: 'Your food is being prepared.' }
                : { title: 'Packing your order', subtitle: 'The shop is getting your items ready.' };
        case 'picked_up':
        case 'shipped':
            return { title: 'Picked up', subtitle: 'Your order has left the shop.' };
        case 'out_for_delivery':
            return { title: 'On the way to you', subtitle: 'Keep your phone nearby.' };
        case 'delivered':
            return { title: 'Order delivered', subtitle: 'Enjoy! Thank you for ordering.' };
        case 'cancelled':
            return { title: 'Order cancelled', subtitle: 'This order will not be delivered.' };
        default:
            return { title: 'Order placed', subtitle: 'Waiting for the shop to confirm.' };
    }
}
