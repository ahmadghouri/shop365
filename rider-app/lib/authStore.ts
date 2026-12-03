import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import api, { setSessionEndedHandler } from './apiClient';
import { queryClient } from './queryClient';
import { unregisterPushToken } from './alerts';
import { stopDeliveryTracking } from './deliveryTracking';

export type Rider = {
    _id: string;
    name: string;
    phone_no: string;
    image?: string;
    vehicle_type?: string;
    vehicle_no?: string;
    business_id?: string | null;
    status?: string;
    /** On duty (saved on the server). Missing on old sessions = online. */
    is_online?: boolean;
};

type AuthState = {
    token: string | null;
    rider: Rider | null;
    loading: boolean;
    /** Why the rider was signed out (shown once on the login screen). */
    notice: string;
    /** App start par saved session load karo. */
    loadSession: () => Promise<void>;
    /** Phone + password se rider login. */
    login: (phone_no: string, password: string) => Promise<void>;
    logout: (notice?: string) => Promise<void>;
    /** Merge fresh profile fields (e.g. new photo) into the saved rider. */
    updateRider: (patch: Partial<Rider>) => Promise<void>;
};

export const useAuthStore = create<AuthState>((set, get) => ({
    token: null,
    rider: null,
    loading: true,
    notice: '',

    loadSession: async () => {
        try {
            const token = await AsyncStorage.getItem('rider_token');
            const riderRaw = await AsyncStorage.getItem('rider_profile');
            set({
                token: token || null,
                rider: riderRaw ? JSON.parse(riderRaw) : null,
                loading: false,
            });
            // Refresh the saved profile (online status, photo…). A dead session
            // (deleted / deactivated rider) is caught by the 401/403 handler.
            if (token) {
                api.get('/rider/me')
                    .then((res) => {
                        const r = res.data?.data;
                        if (!r) return;
                        const { name, image, vehicle_type, vehicle_no, business_id, status, is_online } = r;
                        return get().updateRider({ name, image, vehicle_type, vehicle_no, business_id, status, is_online });
                    })
                    .catch(() => {});
            }
        } catch {
            set({ loading: false });
        }
    },

    login: async (phone_no, password) => {
        const res = await api.post('/rider/login', { phone_no, password });
        const token: string = res.data?.token;
        const rider: Rider = res.data?.data;
        await AsyncStorage.setItem('rider_token', token);
        await AsyncStorage.setItem('rider_profile', JSON.stringify(rider));
        queryClient.clear(); // nothing cached from a previous rider
        set({ token, rider, notice: '' });
    },

    updateRider: async (patch) => {
        const current = get().rider;
        if (!current) return;
        const rider = { ...current, ...patch };
        await AsyncStorage.setItem('rider_profile', JSON.stringify(rider));
        set({ rider });
    },

    logout: async (notice = '') => {
        // A normal logout still has a valid token: stop alerts to this phone first.
        // (When the session already ended, the server would refuse anyway.)
        if (!notice) await unregisterPushToken();
        await stopDeliveryTracking();
        await AsyncStorage.multiRemove(['rider_token', 'rider_profile']);
        queryClient.clear(); // next rider on this phone must not see these orders/wallet
        set({ token: null, rider: null, notice });
    },
}));

// Token rejected / account deactivated → sign out once and explain why.
setSessionEndedHandler((reason) => {
    if (useAuthStore.getState().token) useAuthStore.getState().logout(reason);
});
