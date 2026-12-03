import { Platform, Vibration } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import { saveRiderPushToken } from './riderOrders';

/**
 * New-order alerts.
 *  - App open: the socket delivers `rider_alert` → we show a local notification.
 *  - App in background / closed: the backend sends an Expo push to the token
 *    registered here (needs an EAS projectId — see registerPushToken).
 * The bell on the home screen mutes/unmutes the alert sound.
 */

const SOUND_KEY = 'rider_alert_sound';
let soundOn = true;
// When a push token is registered, the server's push already rings the phone,
// so the socket alert must not add a second (local) notification.
let pushRegistered = false;

Notifications.setNotificationHandler({
    handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: soundOn,
        shouldSetBadge: false,
    }),
});

export async function loadAlertSound(): Promise<boolean> {
    soundOn = (await AsyncStorage.getItem(SOUND_KEY)) !== 'off';
    return soundOn;
}

export async function setAlertSound(on: boolean) {
    soundOn = on;
    await AsyncStorage.setItem(SOUND_KEY, on ? 'on' : 'off');
}

/** Ask for notification permission and set up the loud Android channel. */
export async function prepareAlerts(): Promise<boolean> {
    if (Platform.OS === 'android') {
        // "default" is the channel Expo pushes use when none is given.
        await Notifications.setNotificationChannelAsync('default', {
            name: 'New orders',
            importance: Notifications.AndroidImportance.MAX,
            sound: 'default',
            vibrationPattern: [0, 400, 200, 400],
            lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
        });
    }
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return true;
    const asked = await Notifications.requestPermissionsAsync();
    return asked.granted;
}

/**
 * Register this phone for background push. Expo push tokens need the app's EAS
 * project id (app.json → expo.extra.eas.projectId, created by `eas init`).
 * Without it the app still alerts while open (socket), just not in background.
 */
export async function registerPushToken(): Promise<boolean> {
    try {
        const projectId =
            (Constants.expoConfig?.extra as any)?.eas?.projectId ?? Constants.easConfig?.projectId;
        if (!projectId) {
            console.warn('Push alerts off: no EAS projectId in app config (run `eas init`).');
            return false;
        }
        const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
        await saveRiderPushToken(data);
        pushRegistered = true;
        return true;
    } catch (err: any) {
        console.warn('Push registration failed:', err?.message);
        return false;
    }
}

/** Forget this phone's push token (logout), so the next rider isn't alerted for us. */
export async function unregisterPushToken() {
    pushRegistered = false;
    await saveRiderPushToken('').catch(() => {});
}

/** Alert that arrived over the live socket while the app is running. */
export async function showLiveAlert(title: string, body: string) {
    if (soundOn) Vibration.vibrate([0, 400, 200, 400]);
    if (pushRegistered) return; // the push for the same event shows the banner
    await Notifications.scheduleNotificationAsync({
        content: { title, body, sound: soundOn ? 'default' : undefined },
        trigger: null,
    }).catch(() => {});
}
