import './global.css';
import { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import { ActivityIndicator, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { QueryClientProvider } from '@tanstack/react-query';
import { AppBackground } from '@/components/AppBackground';
import { AuthScreen } from '@/pages/AuthScreen';
import { LocationPermissionScreen, LOCATION_ONBOARDED_KEY } from '@/components/LocationPermissionScreen';
import { RiderHomePage } from '@/pages/RiderHomePage';
import { useAuthStore } from '@/lib/authStore';
import { queryClient } from '@/lib/queryClient';

function Root() {
    const { token, loading, loadSession } = useAuthStore();
    // null = still checking; true = show the location intro (first run, no permission yet)
    const [askLocation, setAskLocation] = useState(null);

    useEffect(() => {
        loadSession();
    }, [loadSession]);

    useEffect(() => {
        (async () => {
            try {
                const [seen, perm] = await Promise.all([
                    AsyncStorage.getItem(LOCATION_ONBOARDED_KEY),
                    Location.getForegroundPermissionsAsync(),
                ]);
                setAskLocation(!seen && !perm.granted);
            } catch {
                setAskLocation(false);
            }
        })();
    }, []);

    if (loading || askLocation === null) {
        return (
            <AppBackground>
                <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
                    <ActivityIndicator size="large" color="#EAB308" />
                </View>
            </AppBackground>
        );
    }

    if (askLocation) return <LocationPermissionScreen onDone={() => setAskLocation(false)} />;

    return token ? <RiderHomePage /> : <AuthScreen />;
}

export default function App() {
    return (
        <QueryClientProvider client={queryClient}>
            <SafeAreaProvider>
                <StatusBar style="dark" />
                <Root />
            </SafeAreaProvider>
        </QueryClientProvider>
    );
}
