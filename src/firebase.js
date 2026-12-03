import { initializeApp, getApps } from 'firebase/app';
import { getAuth, connectAuthEmulator } from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator } from 'firebase/firestore';
import { getFunctions, connectFunctionsEmulator } from 'firebase/functions';
import { getStorage } from 'firebase/storage';
import { getAnalytics, isSupported } from 'firebase/analytics';

const useEmulators = import.meta.env.VITE_USE_EMULATORS === 'true';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || (useEmulators ? 'demo-api-key' : undefined),
  authDomain:
    import.meta.env.VITE_FIREBASE_AUTH_DOMAIN ||
    (useEmulators ? 'demo-triya-designs.firebaseapp.com' : undefined),
  projectId:
    import.meta.env.VITE_FIREBASE_PROJECT_ID ||
    (useEmulators ? 'demo-triya-designs' : undefined),
  storageBucket:
    import.meta.env.VITE_FIREBASE_STORAGE_BUCKET ||
    (useEmulators ? 'demo-triya-designs.appspot.com' : undefined),
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID || (useEmulators ? '1:000000000000:web:demo' : undefined),
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID,
};

// Check if variables are configured (or local emulators are explicitly enabled)
const isFirebaseConfigured = !!(
  useEmulators ||
  (import.meta.env.VITE_FIREBASE_API_KEY && import.meta.env.VITE_FIREBASE_PROJECT_ID)
);

let app = null;
let db = null;
let auth = null;
let functions = null;
let storage = null;
let analytics = null;
let emulatorsConnected = false;

if (isFirebaseConfigured) {
  try {
    app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];
    db = getFirestore(app);
    auth = getAuth(app);
    functions = getFunctions(app);
    storage = getStorage(app);

    if (useEmulators && !emulatorsConnected) {
      connectFirestoreEmulator(db, '127.0.0.1', 8080);
      connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
      connectFunctionsEmulator(functions, '127.0.0.1', 5001);
      emulatorsConnected = true;
    }

    // Safe initialization for Analytics (skip in emulator mode or when GPC is enabled; handle blocked cookies/IndexedDB)
    const isGpcEnabled =
      typeof navigator !== 'undefined' && navigator.globalPrivacyControl === true;
    if (!useEmulators && !isGpcEnabled && firebaseConfig.measurementId) {
      isSupported()
        .then((supported) => {
          const gpcStillDisabled =
            typeof navigator === 'undefined' || navigator.globalPrivacyControl !== true;
          if (supported && gpcStillDisabled) {
            analytics = getAnalytics(app);
          }
        })
        .catch((err) => {
          console.warn('Firebase Analytics is not supported in this environment:', err);
        });
    }
  } catch (error) {
    console.error('Firebase initialization failed:', error);
  }
} else {
  console.warn(
    'Firebase environment variables are missing. B2B Quote Form is running in offline/mock submission mode. ' +
      'To enable live submissions, please create a .env file with VITE_FIREBASE_* credentials.'
  );
}

export {
  app,
  db,
  auth,
  functions,
  storage,
  isFirebaseConfigured,
  useEmulators,
  analytics,
};
