'use client';
import { getApp, getApps, initializeApp } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';

function nexoraApp() {
  if (typeof window === 'undefined') return null;
  const config = {
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
    authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  };
  if (!config.apiKey || !config.authDomain || !config.projectId || !config.appId) return null;
  const app = getApps().some(a => a.name === 'nexora') ? getApp('nexora') : initializeApp(config, 'nexora');
  return app;
}

export function nexoraFirestore(): Firestore | null {
  const app = nexoraApp();
  return app ? getFirestore(app) : null;
}

export function nexoraAuth(): Auth | null {
  const app = nexoraApp();
  return app ? getAuth(app) : null;
}
