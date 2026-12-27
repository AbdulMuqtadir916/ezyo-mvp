import { getAdminAuth } from "@/lib/firebase/admin";

/**
 * Supabase treats a Firebase user as logged in only when their token has
 * role: "authenticated". Firebase does not add it, so this does. It gives no
 * other permission: those come from the database.
 */
export async function POST(request: Request) {
  const token = request.headers
    .get("authorization")
    ?.match(/^Bearer (.+)$/)?.[1];
  if (!token) return unauthorized();

  const auth = getAdminAuth();
  let uid: string;
  try {
    const decoded = await auth.verifyIdToken(token);
    if (!decoded.phone_number) return unauthorized();
    uid = decoded.uid;
  } catch {
    return unauthorized();
  }

  const { customClaims } = await auth.getUser(uid);
  if (customClaims?.role !== "authenticated") {
    // This call replaces all claims, so keep the ones already there.
    await auth.setCustomUserClaims(uid, {
      ...customClaims,
      role: "authenticated",
    });
  }
  return new Response(null, { status: 204 });
}

function unauthorized() {
  return Response.json({ error: "Sign in again." }, { status: 401 });
}
