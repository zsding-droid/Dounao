import type { Auth } from 'firebase/auth';
import type { Firestore } from 'firebase/firestore';
import type { FirebaseStorage } from 'firebase/storage';
import type { FirebaseApp } from 'firebase/app';

const env = (import.meta as { env?: Record<string, string | undefined> }).env ?? {};

const config = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: env.VITE_FIREBASE_APP_ID,
};

export const isFirebaseConfigured = Boolean(config.apiKey && config.projectId && config.appId);

let cachedApp: FirebaseApp | null = null;
let cachedAuth: Auth | null = null;
let cachedDb: Firestore | null = null;
let cachedStorage: FirebaseStorage | null = null;

export async function getFirebaseApp(): Promise<FirebaseApp | null> {
  if (!isFirebaseConfigured) return null;
  if (cachedApp) return cachedApp;
  const { getApp, getApps, initializeApp } = await import('firebase/app');
  cachedApp = getApps().length ? getApp() : initializeApp(config);
  return cachedApp;
}

/** Retourne null quand les variables VITE_FIREBASE_* ne sont pas renseignées. */
export async function getFirebaseAuth(): Promise<Auth | null> {
  if (cachedAuth) return cachedAuth;
  const app = await getFirebaseApp();
  if (!app) return null;
  const { getAuth } = await import('firebase/auth');
  cachedAuth = getAuth(app);
  return cachedAuth;
}

export async function getFirebaseDb(): Promise<Firestore | null> {
  if (cachedDb) return cachedDb;
  const app = await getFirebaseApp();
  if (!app) return null;
  const { getFirestore } = await import('firebase/firestore');
  cachedDb = getFirestore(app);
  return cachedDb;
}

export async function getFirebaseStorage(): Promise<FirebaseStorage | null> {
  if (cachedStorage) return cachedStorage;
  const app = await getFirebaseApp();
  if (!app) return null;
  const { getStorage } = await import('firebase/storage');
  cachedStorage = getStorage(app);
  return cachedStorage;
}

export default getFirebaseApp;
