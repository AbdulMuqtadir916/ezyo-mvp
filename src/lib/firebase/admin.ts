import "server-only";
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getMessaging } from "firebase-admin/messaging";

function required(name: string, value: string | undefined) {
  if (!value) throw new Error(`Missing environment variable: ${name}`);
  return value;
}

function getAdminApp() {
  return (
    getApps()[0] ??
    initializeApp({
      credential: cert({
        projectId: required(
          "NEXT_PUBLIC_FIREBASE_PROJECT_ID",
          process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
        ),
        clientEmail: required(
          "FIREBASE_CLIENT_EMAIL",
          process.env.FIREBASE_CLIENT_EMAIL,
        ),
        // Vercel may store the line breaks in the key as the two characters \n.
        privateKey: required(
          "FIREBASE_PRIVATE_KEY",
          process.env.FIREBASE_PRIVATE_KEY,
        ).replaceAll("\\n", "\n"),
      }),
    })
  );
}

export const getAdminAuth = () => getAuth(getAdminApp());

/** Sends push alerts. */
export const getAdminMessaging = () => getMessaging(getAdminApp());
