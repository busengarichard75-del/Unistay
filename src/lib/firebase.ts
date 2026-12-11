import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth, type Auth } from "firebase/auth";
import { getFirestore, type Firestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY!,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN!,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID!,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET!,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID!,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID!,
};

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

// ─────────────────────────────────────────────────────────
// Lazy instances — nothing browser-only runs at import time.
// This makes firebase.ts safe to import from server components.
// The actual getAuth() / getFirestore() calls happen on first
// access (i.e. inside a client useEffect), never during SSR.
// ─────────────────────────────────────────────────────────
let _auth: Auth | null = null;
let _db: Firestore | null = null;

function getAuthInstance(): Auth {
  if (typeof window === "undefined") {
    throw new Error(
      "[firebase] auth is client-only — do not access it during SSR."
    );
  }
  if (!_auth) _auth = getAuth(app);
  return _auth;
}

function getDbInstance(): Firestore {
  if (typeof window === "undefined") {
    throw new Error(
      "[firebase] db is client-only — do not access it during SSR."
    );
  }
  if (!_db) _db = getFirestore(app);
  return _db;
}

export const auth = new Proxy({} as Auth, {
  get(_target, prop) {
    const instance = getAuthInstance();
    const value = Reflect.get(instance, prop, instance);
    return typeof value === "function" ? value.bind(instance) : value;
  },
});

export const db = new Proxy({} as Firestore, {
  get(_target, prop) {
    const instance = getDbInstance();
    const value = Reflect.get(instance, prop, instance);
    return typeof value === "function" ? value.bind(instance) : value;
  },
});