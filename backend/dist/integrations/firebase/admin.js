"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ensureFirebaseAdminInitialized = ensureFirebaseAdminInitialized;
exports.getFirebaseAuth = getFirebaseAuth;
const firebase_admin_1 = __importDefault(require("firebase-admin"));
const env_1 = require("../../config/env");
let initialized = false;
function normalizePrivateKey(privateKey) {
    // Private keys often come with escaped newlines: \n
    // Convert them back to actual newlines.
    return privateKey.replace(/\\n/g, '\n');
}
async function ensureFirebaseAdminInitialized() {
    if (initialized)
        return;
    if (firebase_admin_1.default.apps.length === 0) {
        const projectId = env_1.env.FIREBASE_PROJECT_ID;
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
        firebase_admin_1.default.initializeApp({
            credential: firebase_admin_1.default.credential.cert({
                projectId,
                clientEmail,
                privateKey,
            }),
            projectId,
        });
    }
    initialized = true;
}
function getFirebaseAuth() {
    if (!initialized && firebase_admin_1.default.apps.length === 0) {
        throw new Error('Firebase Admin SDK not initialized. Call ensureFirebaseAdminInitialized() first.');
    }
    return firebase_admin_1.default.auth();
}
//# sourceMappingURL=admin.js.map