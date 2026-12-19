// src/lib/firebase-admin.ts
import { getApps, getApp, initializeApp, cert } from "firebase-admin/app";
import type { App } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import type { Firestore } from "firebase-admin/firestore";
import { getAuth } from "firebase-admin/auth";
import type { Auth } from "firebase-admin/auth";

function getAdminApp(): App {
  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n");

  if (!projectId || !clientEmail || !privateKey) {
    throw new Error(
      `Firebase Admin environment variables are missing:\n` +
        `FIREBASE_PROJECT_ID: ${projectId ? "✅" : "❌"}\n` +
        `FIREBASE_CLIENT_EMAIL: ${clientEmail ? "✅" : "❌"}\n` +
        `FIREBASE_PRIVATE_KEY: ${privateKey ? "✅" : "❌"}\n\n` +
        `Please add these variables to your .env.local file.`
    );
  }

  if (getApps().length === 0) {
    const app = initializeApp({
      credential: cert({ projectId, clientEmail, privateKey }),
      projectId,
    });

    // ⭐ Force REST/HTTPS transport instead of gRPC.
    //
    // gRPC has its own DNS resolver (separate from the OS resolver) that
    // fails in some networks/VPNs/ISPs with:
    //   "14 UNAVAILABLE: Name resolution failed for target dns:firestore.googleapis.com:443"
    //
    // REST uses Node's native HTTP stack (standard OS DNS) — more reliable.
    // Must be called once, before any reads/writes. Wrapped in try/catch so
    // it's safe if settings were already applied by another code path.
    try {
      getFirestore(app).settings({ preferRest: true });
    } catch {
      // Already configured or not supported on this runtime — safe to ignore.
    }

    return app;
  }

  return getApp();
}

export function getFirestoreDb(): Firestore {
  return getFirestore(getAdminApp());
}

export function getAuthAdmin(): Auth {
  return getAuth(getAdminApp());
}

export function getDb(): Firestore {
  return getFirestoreDb();
}

export const db = new Proxy({} as Firestore, {
  get(_target, prop) {
    const instance = getFirestoreDb();
    const value = Reflect.get(instance, prop, instance);
    return typeof value === "function" ? value.bind(instance) : value;
  },
});