import { getApps, initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore/lite';

function firebaseOptions() {
  return {
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId: import.meta.env.VITE_FIREBASE_APP_ID,
  };
}

export function hasFirebaseConfig() {
  const options = firebaseOptions();
  return Boolean(options.apiKey && options.authDomain && options.projectId && options.appId);
}

export function initializeFirebase() {
  if (!hasFirebaseConfig()) {
    throw new Error('Firebase-asetukset puuttuvat. Kopioi .env.example tiedostoksi .env ja täytä arvot.');
  }

  const app = getApps()[0] || initializeApp(firebaseOptions());
  return { app, db: getFirestore(app) };
}
