// Extends app.json with values from .env (Expo loads .env automatically).
module.exports = ({ config }) => ({
  ...config,
  android: {
    ...config.android,
    permissions: [
      ...(config.android?.permissions || []),
      'android.permission.ACCESS_FINE_LOCATION',
      'android.permission.ACCESS_COARSE_LOCATION',
    ],
    config: {
      ...config.android?.config,
      googleMaps: { apiKey: process.env.EXPO_PUBLIC_GOOGLE_MAPS_ANDROID_KEY },
    },
  },
  ios: {
    ...config.ios,
    // Keep sharing the rider's location with the customer when the screen is off.
    infoPlist: {
      ...config.ios?.infoPlist,
      UIBackgroundModes: ['location', 'remote-notification'],
    },
    config: {
      ...config.ios?.config,
      googleMapsApiKey: process.env.EXPO_PUBLIC_GOOGLE_MAPS_IOS_KEY,
    },
  },
  plugins: [
    ...(config.plugins || []),
    [
      'expo-location',
      {
        locationWhenInUsePermission:
          'Rider App uses your location to guide you to the customer and share your position with them during a delivery.',
        locationAlwaysAndWhenInUsePermission:
          'Rider App keeps sharing your location with the customer during a delivery, even when the screen is off.',
        // Android: a "delivery in progress" notification keeps tracking alive in the background.
        isAndroidBackgroundLocationEnabled: true,
        isAndroidForegroundServiceEnabled: true,
        isIosBackgroundLocationEnabled: true,
      },
    ],
    // New-order alerts (sound + banner)
    'expo-notifications',
    // WorkManager (used by expo-notifications / task manager) creates its Room
    // database by name at runtime; R8 must not strip it or the release app
    // crashes on launch.
    [
      'expo-build-properties',
      {
        android: {
          extraProguardRules: [
            '-keep class * extends androidx.room.RoomDatabase { <init>(); }',
            '-keep class androidx.work.impl.WorkDatabase_Impl { *; }',
            '-keep class androidx.work.** { *; }',
            '-keep class androidx.room.** { *; }',
            '-dontwarn androidx.room.paging.**',
          ].join('\n'),
        },
      },
    ],
  ],
});
