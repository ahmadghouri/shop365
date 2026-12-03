import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { sendRiderLocation } from './riderOrders';

/**
 * Background location while the rider has an order: keeps the customer's
 * tracking moving with the screen off or the app in the background. On
 * Android this runs as a foreground service with a "Delivery in progress"
 * notification (required by the OS for background location).
 *
 * The task MUST be defined at startup — this file is imported from index.js.
 */
export const DELIVERY_LOCATION_TASK = 'rider-delivery-location';

TaskManager.defineTask<{ locations: Location.LocationObject[] }>(
    DELIVERY_LOCATION_TASK,
    async ({ data, error }) => {
        if (error || !data?.locations?.length) return;
        const last = data.locations[data.locations.length - 1];
        // Fails silently offline; the next update tries again.
        await sendRiderLocation(last.coords.latitude, last.coords.longitude).catch(() => {});
    }
);

/**
 * - 'background': tracking runs even with the screen off
 * - 'foreground': only "while using the app" was allowed (app must stay open)
 * - 'denied': no location permission at all
 */
export type TrackingMode = 'background' | 'foreground' | 'denied';

export async function startDeliveryTracking(): Promise<TrackingMode> {
    const fg = await Location.getForegroundPermissionsAsync();
    const fgOk = fg.granted || (await Location.requestForegroundPermissionsAsync()).granted;
    if (!fgOk) return 'denied';

    const bg = await Location.getBackgroundPermissionsAsync();
    const bgOk = bg.granted || (await Location.requestBackgroundPermissionsAsync()).granted;
    if (!bgOk) return 'foreground';

    if (!(await Location.hasStartedLocationUpdatesAsync(DELIVERY_LOCATION_TASK).catch(() => false))) {
        await Location.startLocationUpdatesAsync(DELIVERY_LOCATION_TASK, {
            // Balanced + 10s / 20m is plenty for a map pin and much kinder to the battery.
            accuracy: Location.Accuracy.Balanced,
            timeInterval: 10_000,
            distanceInterval: 20,
            pausesUpdatesAutomatically: false,
            activityType: Location.ActivityType.AutomotiveNavigation,
            showsBackgroundLocationIndicator: true,
            foregroundService: {
                notificationTitle: 'Delivery in progress',
                notificationBody: 'Sharing your location with the customer',
                notificationColor: '#EAB308',
            },
        });
    }
    return 'background';
}

export async function stopDeliveryTracking() {
    if (await Location.hasStartedLocationUpdatesAsync(DELIVERY_LOCATION_TASK).catch(() => false)) {
        await Location.stopLocationUpdatesAsync(DELIVERY_LOCATION_TASK).catch(() => {});
    }
}
