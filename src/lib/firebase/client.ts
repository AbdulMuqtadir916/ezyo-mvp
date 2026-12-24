import { getApps, initializeApp } from "firebase/app";
import { getAuth, type Auth } from "firebase/auth";

const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

export const isFirebaseConfigured = Boolean(config.apiKey && config.projectId);

export const getFirebaseApp = () => getApps()[0] ?? initializeApp(config);

/** Browser only. Firebase keeps the login on the phone until the person logs out. */
export function getFirebaseAuth(): Auth {
  const auth = getAuth(getFirebaseApp());
  if (process.env.NODE_ENV === "development") {
    // Firebase refuses its robot check on localhost. This skips it, and then
    // only the test numbers set in the Firebase console can log in.
    auth.settings.appVerificationDisabledForTesting = true;
  }
  return auth;
}
