import { Alert, View, useWindowDimensions } from 'react-native';
import { useState, useEffect, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import { SplashScreen } from '../components/SplashScreen';
import { LocationPermissionScreen } from '../components/LocationPermissionScreen';
import { WelcomeScreen } from '../components/WelcomeScreen';
import { RegisterScreen } from '../components/RegisterScreen';
import { LoginScreen } from '../components/LoginScreen';
import { FloatingCartBar } from '../components/FloatingCartBar';
import { BottomTabBar } from '../components/home/BottomTabBar';
import {
    connectSocket,
    disconnectSocket,
    setSecurityNotificationHandler,
} from '../lib/socketService';
import { HomePage } from './HomePage';
import { CategoryDetailPage } from './CategoryDetailPage';
import { ProviderDetailPage } from './ProviderDetailPage';
import { BackendProductDetailPage } from './BackendProductDetailPage';
import { CartPage } from './CartPage';
import { MonthlyGroceryPage } from './MonthlyGroceryPage';
import { ProfilePage } from './ProfilePage';
import { EditProfilePage } from './EditProfilePage';
import { ChangePasswordPage } from './ChangePasswordPage';
import { SecurityPage } from '../components/security/SecurityPage';
import { ThemePage } from './ThemePage';
import { MyReviewsPage } from './MyReviewsPage';
import { InviteFriendsPage } from './InviteFriendsPage';
import { FeedbackPage } from './FeedbackPage';
import { VouchersPage } from './VouchersPage';
import { AddressesPage } from './AddressesPage';
import { NotificationSettingsPage } from './NotificationSettingsPage';
import { useNotificationSettingsStore } from '../lib/notificationSettingsStore';
import { OrderHistoryPage } from './OrderHistoryPage';
import { CheckoutPage } from './CheckoutPage';
import { NotificationPage } from './NotificationPage';
import { OrderTrackingPage } from './OrderTrackingPage';
import { RiderPage } from './RiderPage';
import { useAuthStore } from '../lib/authStore';
import { useCartStore } from '../lib/cartStore';
import { useNotificationStore } from '../lib/notificationStore';
import { fetchNotifications, toLocalNotifications } from '../api/notifications/notification.service';
import {
    registerForPushNotificationsAsync,
    registerPushToken,
    setupPushNotificationListeners,
} from '../lib/pushNotifications';

/**
 * Router owns all app-level navigation state and decides which screen to
 * render. App.js only wires up the providers and renders <Router />.
 */
export function Router() {
    const [screen, setScreen] = useState('Splash');
    const [activeCategory, setActiveCategory] = useState(null);
    const [activeProvider, setActiveProvider] = useState(null);
    const [activeProduct, setActiveProduct] = useState(null);
    const [activeTab, setActiveTab] = useState('home');
    const [showCheckout, setShowCheckout] = useState(false);
    const [excludedOrderVendorIds, setExcludedOrderVendorIds] = useState([]);
    const [monthlyReturnToCart, setMonthlyReturnToCart] = useState(false);
    const [isPackageCartOpen, setIsPackageCartOpen] = useState(false);
    const [cartSelectedCardId, setCartSelectedCardId] = useState('');
    const [trackingOrder, setTrackingOrder] = useState(null);
    const [showEditProfile, setShowEditProfile] = useState(false);
    const [showChangePassword, setShowChangePassword] = useState(false);
    const [showSecurity, setShowSecurity] = useState(false);
    const [showTheme, setShowTheme] = useState(false);
    const [showReviews, setShowReviews] = useState(false);
    const [showInvite, setShowInvite] = useState(false);
    const [showFeedback, setShowFeedback] = useState(false);
    const [showVouchers, setShowVouchers] = useState(false);
    const [showAddresses, setShowAddresses] = useState(false);
    const [showNotifSettings, setShowNotifSettings] = useState(false);
    const [showRider, setShowRider] = useState(false);
    const { isAuthenticated, loadToken } = useAuthStore();
    const loadCart = useCartStore((s) => s.loadCart);
    const { width } = useWindowDimensions();
    const isSmallScreen = width < 380;
    const isTinyScreen = width < 340;
    const isUltraTinyScreen = width < 320;
    const cartBottomHome = isUltraTinyScreen ? 68 : isTinyScreen ? 72 : isSmallScreen ? 78 : 88;
    const cartBottomDetail = isUltraTinyScreen ? 84 : isTinyScreen ? 88 : isSmallScreen ? 94 : 104;

    useEffect(() => {
        loadToken();
        useNotificationSettingsStore.getState().loadSettings();
    }, []);
    useEffect(() => {
        if (isAuthenticated) {
            loadCart();
            const token = useAuthStore.getState().token;
            if (token) connectSocket(token);
            registerForPushNotificationsAsync()
                .then((pushToken) => pushToken && registerPushToken(pushToken))
                .catch((error) => console.warn('Push token registration failed', error));
            fetchNotifications(1, 20)
                .then((res) =>
                    useNotificationStore.getState().setNotifications(toLocalNotifications(res.data))
                )
                .catch(() => {});
        } else {
            disconnectSocket();
            setShowSecurity(false);
            setShowInvite(false);
            setShowFeedback(false);
            setShowVouchers(false);
            setActiveTab('home');
        }
    }, [isAuthenticated]);
    useEffect(
        () =>
            setupPushNotificationListeners((data) => {
                if (!useAuthStore.getState().isAuthenticated) return;
                if (data?.type === 'security') {
                    setShowSecurity(true);
                } else if (data?.type === 'rider_application') {
                    setShowRider(true);
                } else if (data?.type === 'feedback') {
                    setShowFeedback('mine');
                } else {
                    setActiveTab('notifications');
                }
            }),
        []
    );

    // Live socket security notifications → open SecurityPage immediately
    useEffect(() => {
        setSecurityNotificationHandler(() => {
            if (!useAuthStore.getState().isAuthenticated) return;
            setShowSecurity(true);
        });
    }, []);
    useEffect(() => {
        if (screen === 'Splash') {
            const timer = setTimeout(async () => {
                try {
                    const { status } = await Location.getForegroundPermissionsAsync();
                    const onboarded = await AsyncStorage.getItem('location_onboarded');
                    if (status === 'granted' || onboarded === '1') {
                        setScreen('Welcome');
                    } else {
                        setScreen('Location');
                    }
                } catch {
                    setScreen('Location');
                }
            }, 2500);
            return () => clearTimeout(timer);
        }
    }, [screen]);

    const navigateForward = useCallback((target) => setScreen(target), []);
    const navigateBack = useCallback((target) => setScreen(target), []);

    if (screen === 'Splash') {
        return (
            <View style={{ flex: 1 }}>
                <SplashScreen />
            </View>
        );
    }

    if (isAuthenticated) {
        // Sub-screens — no tabbar
        if (trackingOrder) {
            return (
                <View style={{ flex: 1 }}>
                    <OrderTrackingPage
                        orderId={trackingOrder._id}
                        initialOrder={trackingOrder}
                        onBack={() => setTrackingOrder(null)}
                    />
                </View>
            );
        }

        if (showCheckout) {
            return (
                <View style={{ flex: 1 }}>
                    <CheckoutPage
                        excludeVendorIds={excludedOrderVendorIds}
                        onBack={() => {
                            setExcludedOrderVendorIds([]);
                            setShowCheckout(false);
                        }}
                        onSuccess={() => {
                            setExcludedOrderVendorIds([]);
                            setShowCheckout(false);
                            setActiveTab('orders');
                        }}
                    />
                </View>
            );
        }

        if (activeProduct) {
            return (
                <View style={{ flex: 1 }}>
                    <BackendProductDetailPage
                        productId={String(activeProduct.id || activeProduct._id)}
                        previewImage={activeProduct.image}
                        onBack={() => setActiveProduct(null)}
                        onAddToCart={() => {}}
                        onBuyNow={() => {
                            setActiveProduct(null);
                            setActiveTab('cart');
                        }}
                    />
                    <FloatingCartBar
                        onPress={() => {
                            setActiveProduct(null);
                            setActiveTab('cart');
                        }}
                        bottom={cartBottomDetail}
                    />
                </View>
            );
        }

        if (showEditProfile) {
            return <EditProfilePage onBack={() => setShowEditProfile(false)} />;
        }

        if (showChangePassword) {
            return <ChangePasswordPage onBack={() => setShowChangePassword(false)} />;
        }

        if (showSecurity) {
            return (
                <SecurityPage
                    onBack={() => setShowSecurity(false)}
                    onLogout={() => setActiveTab('home')}
                />
            );
        }

        if (showTheme) {
            return <ThemePage onBack={() => setShowTheme(false)} />;
        }

        if (showReviews) {
            return (
                <MyReviewsPage
                    onBack={() => setShowReviews(false)}
                    onOpenOrder={(orderId) => {
                        setShowReviews(false);
                        setTrackingOrder({ _id: orderId });
                    }}
                />
            );
        }

        if (showFeedback) {
            return (
                <FeedbackPage
                    onBack={() => setShowFeedback(false)}
                    initialTab={showFeedback === 'mine' ? 'mine' : 'new'}
                />
            );
        }

        if (showInvite) {
            return (
                <InviteFriendsPage
                    onBack={() => setShowInvite(false)}
                    onVouchers={() => {
                        setShowInvite(false);
                        setShowVouchers(true);
                    }}
                />
            );
        }

        if (showVouchers) {
            return (
                <VouchersPage
                    onBack={() => setShowVouchers(false)}
                    onInviteFriends={() => {
                        setShowVouchers(false);
                        setShowInvite(true);
                    }}
                />
            );
        }

        if (showAddresses) {
            return <AddressesPage onBack={() => setShowAddresses(false)} />;
        }

        if (showNotifSettings) {
            return <NotificationSettingsPage onBack={() => setShowNotifSettings(false)} />;
        }

        if (showRider) {
            return <RiderPage onBack={() => setShowRider(false)} />;
        }

        if (activeProvider) {
            return (
                <View style={{ flex: 1 }}>
                    <ProviderDetailPage
                        businessId={String(activeProvider.id)}
                        initialName={activeProvider.name}
                        onBack={() => setActiveProvider(null)}
                        onProductPress={(product) => setActiveProduct(product)}
                    />
                    <FloatingCartBar
                        onPress={() => {
                            setActiveProvider(null);
                            setActiveTab('cart');
                        }}
                    />
                </View>
            );
        }

        if (activeCategory) {
            return (
                <View style={{ flex: 1 }}>
                    <CategoryDetailPage
                        categoryId={activeCategory.id}
                        title={activeCategory.name}
                        subtitle={activeCategory.subtitle}
                        onBack={() => setActiveCategory(null)}
                        onProductPress={(product) => setActiveProduct(product)}
                        onProviderPress={(provider) => setActiveProvider(provider)}
                    />
                    <FloatingCartBar
                        onPress={() => {
                            setActiveCategory(null);
                            setActiveTab('cart');
                        }}
                    />
                </View>
            );
        }

        // Main tab screens
        const renderTab = () => {
            switch (activeTab) {
                case 'cart':
                    return (
                        <CartPage
                            onBack={() => setActiveTab('home')}
                            onCheckout={(vendorIds) => {
                                setExcludedOrderVendorIds(vendorIds || []);
                                setShowCheckout(true);
                            }}
                            onMonthlyGrocery={() => {
                                setMonthlyReturnToCart(true);
                                setActiveTab('list');
                            }}
                        />
                    );
                case 'list':
                    return (
                        <MonthlyGroceryPage
                            onBack={() => setActiveTab(monthlyReturnToCart ? 'cart' : 'home')}
                            onGoToCart={() => {
                                setMonthlyReturnToCart(false);
                                setActiveTab('cart');
                            }}
                            onPackageCartChange={setIsPackageCartOpen}
                            onViewOrders={() => {
                                setMonthlyReturnToCart(false);
                                setActiveTab('orders');
                            }}
                        />
                    );
                case 'orders':
                    return (
                        <OrderHistoryPage
                            onBack={() => setActiveTab('home')}
                            onTrackOrder={(order) => setTrackingOrder(order)}
                        />
                    );
                case 'profile':
                    return (
                        <ProfilePage
                            onLogout={() => setActiveTab('home')}
                            onBack={() => setActiveTab('home')}
                            onOrderHistory={() => setActiveTab('orders')}
                            onEditProfile={() => setShowEditProfile(true)}
                            onChangePassword={() => setShowChangePassword(true)}
                            onSecurity={() => setShowSecurity(true)}
                            onTheme={() => setShowTheme(true)}
                            onReviews={() => setShowReviews(true)}
                            onVouchers={() => setShowVouchers(true)}
                            onInviteFriends={() => setShowInvite(true)}
                            onFeedback={() => setShowFeedback(true)}
                            onAddresses={() => setShowAddresses(true)}
                            onNotificationSettings={() => setShowNotifSettings(true)}
                            onRider={() => setShowRider(true)}
                            onProvider={() =>
                                Alert.alert(
                                    'Become a Vendor',
                                    'Vendor onboarding is coming soon. Contact support to list your business.'
                                )
                            }
                        />
                    );
                case 'notifications':
                    return (
                        <NotificationPage
                            onBack={() => setActiveTab('home')}
                            onTrackOrder={(orderId) => setTrackingOrder({ _id: orderId })}
                            onSecurity={() => setShowSecurity(true)}
                            onRiderApplication={() => setShowRider(true)}
                            onVouchers={() => setShowVouchers(true)}
                            onFeedback={() => setShowFeedback('mine')}
                        />
                    );
                default: // home
                    return (
                        <HomePage
                            onCategoryPress={(category) => setActiveCategory(category)}
                            onProductPress={(product) => setActiveProduct(product)}
                            onCartPress={() => setActiveTab('cart')}
                            onListPress={() => {
                                setMonthlyReturnToCart(false);
                                setActiveTab('list');
                            }}
                            onOrdersPress={() => setActiveTab('orders')}
                            onProfilePress={() => setActiveTab('profile')}
                            onNotificationPress={() => setActiveTab('notifications')}
                        />
                    );
            }
        };

        return (
            <View style={{ flex: 1 }}>
                {renderTab()}
                {activeTab !== 'cart' && !isPackageCartOpen && (
                    <BottomTabBar
                        activeTab={activeTab}
                        onHomePress={() => setActiveTab('home')}
                        onListPress={() => setActiveTab('list')}
                        onOrdersPress={() => setActiveTab('orders')}
                        onProfilePress={() => setActiveTab('profile')}
                    />
                )}
                {activeTab === 'home' && (
                    <FloatingCartBar onPress={() => setActiveTab('cart')} bottom={cartBottomHome} />
                )}
            </View>
        );
    }

    const renderScreen = () => {
        switch (screen) {
            case 'Location':
                return <LocationPermissionScreen onDone={() => navigateForward('Welcome')} />;
            case 'Register':
                return (
                    <RegisterScreen onSuccess={() => {}} onLogin={() => navigateBack('Login')} />
                );
            case 'Login':
                return (
                    <LoginScreen
                        onSuccess={() => {}}
                        onRegister={() => navigateForward('Register')}
                        onForgotPassword={() => console.log('Forgot password')}
                    />
                );
            default:
                return (
                    <WelcomeScreen
                        onRegister={() => navigateForward('Register')}
                        onLogin={() => navigateForward('Login')}
                    />
                );
        }
    };

    return <View style={{ flex: 1 }}>{renderScreen()}</View>;
}
