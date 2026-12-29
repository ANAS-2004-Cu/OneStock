import AsyncStorage from '@react-native-async-storage/async-storage';
import { initializeApp } from 'firebase/app';
import * as firebaseAuth from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore';
import { Platform } from 'react-native';


// Centralized Firebase initialization
const firebaseConfig = {
  apiKey: "AIzaSyAg3mV79kZOYINI_OB7wcOGE3ek5QXE0yg",
  authDomain: "cs-303-a525a.firebaseapp.com",
  projectId: "cs-303-a525a",
  storageBucket: "cs-303-a525a.firebasestorage.app",
  messagingSenderId: "625620482602",
  appId: "1:625620482602:web:437c2e4902ea95545d2153"
};

// Set to e.g. "127.0.0.1" to develop against the local Firebase emulators.
const emulatorHost = process.env.EXPO_PUBLIC_FIREBASE_EMULATOR_HOST;

const app = initializeApp(emulatorHost ? { ...firebaseConfig, projectId: 'demo-onestock' } : firebaseConfig);

// Without explicit persistence React Native signs the user out on every restart.
// getReactNativePersistence only exists in the React Native build (hence the cast).
export const auth = Platform.OS === 'web'
  ? firebaseAuth.getAuth(app)
  : firebaseAuth.initializeAuth(app, {
    persistence: (firebaseAuth as any).getReactNativePersistence(AsyncStorage),
  });
export const db = getFirestore(app);

if (emulatorHost) {
  firebaseAuth.connectAuthEmulator(auth, `http://${emulatorHost}:9099`, { disableWarnings: true });
  connectFirestoreEmulator(db, emulatorHost, 8080);
}
