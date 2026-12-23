// One time, for issue #8: gives Firebase users who already exist the
// role: "authenticated" claim that Supabase needs. New users get it at login.
//
//   node --env-file=.env.local scripts/add-login-claim.mjs           (only counts)
//   node --env-file=.env.local scripts/add-login-claim.mjs --apply   (changes them)
import { cert, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

const apply = process.argv.includes("--apply");
const {
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: projectId,
  FIREBASE_CLIENT_EMAIL: clientEmail,
  FIREBASE_PRIVATE_KEY: privateKey,
} = process.env;
if (!projectId || !clientEmail || !privateKey) {
  console.error("Fill in the Firebase values in .env.local first.");
  process.exit(1);
}

initializeApp({
  credential: cert({
    projectId,
    clientEmail,
    privateKey: privateKey.replaceAll("\\n", "\n"),
  }),
});
const auth = getAuth();

let total = 0;
let missing = 0;
let pageToken;
do {
  const page = await auth.listUsers(1000, pageToken);
  for (const user of page.users) {
    total += 1;
    if (user.customClaims?.role === "authenticated") continue;
    missing += 1;
    if (apply) {
      await auth.setCustomUserClaims(user.uid, {
        ...user.customClaims,
        role: "authenticated",
      });
    }
  }
  pageToken = page.pageToken;
} while (pageToken);

console.log(
  `${total} users in ${projectId}. ${missing} ${apply ? "were given" : "still need"} the claim.`,
);
