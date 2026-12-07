export const envConfig ={
    mapKey: process.env.NEXT_PUBLIC_GOOGLE_MAP_KEY,
    baseUrl: process.env.NEXT_PUBLIC_BASE_URL,
    socketApi: process.env.NEXT_PUBLIC_SOCKET_URL,
    firebaseVapidKey: process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY!,
    // Public site address, used for absolute links in shared-link previews.
    siteUrl: process.env.NEXT_PUBLIC_SITE_URL || "https://betteroffmarket.com",
    // Google Drive photo import (Google Picker). The "Import from Google
    // Drive" button stays hidden until all three are set.
    googleClientId: process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID,
    googlePickerApiKey: process.env.NEXT_PUBLIC_GOOGLE_PICKER_API_KEY,
    googleProjectNumber: process.env.NEXT_PUBLIC_GOOGLE_PROJECT_NUMBER,
}