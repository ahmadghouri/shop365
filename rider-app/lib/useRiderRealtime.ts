import { useEffect } from 'react';
import { AppState } from 'react-native';
import { io } from 'socket.io-client';
import { useQueryClient } from '@tanstack/react-query';
import { API_BASE_URL } from './apiClient';
import { showLiveAlert } from './alerts';

/**
 * Live connection to the backend while the rider is logged in:
 *  - `rider_orders_changed` → reload the order list (silent)
 *  - `rider_alert`          → reload + sound/banner (new request, assigned, cancelled)
 * Reconnects automatically, and reloads after every (re)connect so nothing
 * that happened while disconnected is missed.
 */
export function useRiderRealtime(token: string | null) {
    const qc = useQueryClient();

    useEffect(() => {
        if (!token) return;
        const reload = () => qc.invalidateQueries({ queryKey: ['riderOrders'] });

        const socket = io(API_BASE_URL, {
            path: '/socket.io',
            auth: { token },
            transports: ['websocket'],
            reconnectionDelayMax: 10_000,
        });
        socket.on('connect', reload);
        socket.on('rider_orders_changed', reload);
        socket.on('rider_alert', (p: { title?: string; body?: string }) => {
            reload();
            showLiveAlert(p?.title || 'New delivery update', p?.body || '');
        });

        // Phones drop idle sockets in the background; reconnect on return.
        const sub = AppState.addEventListener('change', (state) => {
            if (state === 'active') {
                if (!socket.connected) socket.connect();
                reload();
            }
        });

        return () => {
            sub.remove();
            socket.disconnect();
        };
    }, [token, qc]);
}
