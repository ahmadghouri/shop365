// src/config/api.js

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:3000"; // Fallback to local URL if env variable is not set

// Customer app APK. Upload each new build to the server as
// Backend-Node/uploads/shop365.apk and this link keeps working.
export const APP_DOWNLOAD_URL =
  import.meta.env.VITE_APP_DOWNLOAD_URL || `${API_BASE_URL}/uploads/shop365.apk`;
