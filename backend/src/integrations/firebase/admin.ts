import admin from 'firebase-admin';
import { env } from '../../config/env';

let initialized = false;

function normalizePrivateKey(privateKey: string): string {
  // Private keys often come with escaped newlines: \n
  // Convert them back to actual newlines.
  return privateKey.replace(/\\n/g, '\n');
}

export async function ensureFirebaseAdminInitialized(): Promise<void> {
  if (initialized) return;

  if (admin.apps.length === 0) {
    const projectId = env.FIREBASE_PROJECT_ID;

    const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
    if (!clientEmail || clientEmail.trim().length === 0) {
      throw new Error('Missing required env var: FIREBASE_CLIENT_EMAIL');
    }

    const privateKeyRaw = process.env.FIREBASE_PRIVATE_KEY;
    if (!privateKeyRaw || privateKeyRaw.trim().length === 0) {
      throw new Error('Missing required env var: FIREBASE_PRIVATE_KEY');
    }
    const privateKey = normalizePrivateKey(privateKeyRaw);

    // Initialize with explicit service account credentials for production reliability.
    admin.initializeApp({
      credential: admin.credential.cert({
        projectId,
        clientEmail,
        privateKey,
      }),
      projectId,
    });
  }

  initialized = true;
}

export function getFirebaseAuth() {
  if (!initialized && admin.apps.length === 0) {
    throw new Error('Firebase Admin SDK not initialized. Call ensureFirebaseAdminInitialized() first.');
  }
  return admin.auth();
}
