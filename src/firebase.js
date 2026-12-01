import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore, initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from 'firebase/firestore';
const e = import.meta.env;
export const configured = !!e.VITE_FIREBASE_API_KEY;
let app = null;
if (configured) app = initializeApp({apiKey:e.VITE_FIREBASE_API_KEY,authDomain:e.VITE_FIREBASE_AUTH_DOMAIN,projectId:e.VITE_FIREBASE_PROJECT_ID,storageBucket:e.VITE_FIREBASE_STORAGE_BUCKET,messagingSenderId:e.VITE_FIREBASE_MESSAGING_SENDER_ID,appId:e.VITE_FIREBASE_APP_ID});
export const auth = app && getAuth(app);
// Local cache: pages open instantly and Firestore only downloads what changed (far fewer billed reads).
let _db = null;
if (app) { try { _db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) }); } catch { _db = getFirestore(app); } }
export const db = _db;
