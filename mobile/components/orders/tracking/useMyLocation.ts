import { useEffect, useState } from 'react';
import * as Location from 'expo-location';
import type { LatLng } from 'react-native-maps';

/**
 * The customer's own position, read once when the tracking screen opens.
 * Stays on this phone: it is only drawn on the map. Asks for permission only if
 * the user was never asked before; without it, `granted` stays false.
 */
export function useMyLocation(): { granted: boolean; position: LatLng | null } {
    const [granted, setGranted] = useState(false);
    const [position, setPosition] = useState<LatLng | null>(null);

    useEffect(() => {
        let active = true;
        const show = (loc: Location.LocationObject | null) => {
            if (active && loc) setPosition({ latitude: loc.coords.latitude, longitude: loc.coords.longitude });
        };
        (async () => {
            try {
                let permission = await Location.getForegroundPermissionsAsync();
                if (permission.status === 'undetermined') {
                    permission = await Location.requestForegroundPermissionsAsync();
                }
                if (!active || !permission.granted) return;
                setGranted(true);
                // The last known point is instant; the fresh one can take a few seconds.
                show(await Location.getLastKnownPositionAsync());
                show(await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
            } catch {
                // Location is off: the map simply shows the delivery address.
            }
        })();
        return () => {
            active = false;
        };
    }, []);

    return { granted, position };
}
