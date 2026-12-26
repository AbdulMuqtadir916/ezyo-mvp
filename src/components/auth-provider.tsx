"use client";

import * as Sentry from "@sentry/nextjs";
import { onAuthStateChanged, signOut } from "firebase/auth";
import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { forgetDevice, keepAlerts } from "@/lib/alerts";
import { completeLogin, type Profile } from "@/lib/auth/complete-login";
import { getFirebaseAuth, isFirebaseConfigured } from "@/lib/firebase/client";

type AuthState = {
  /** Also while the profile is still loading. Null until this is known. */
  isSignedIn: boolean | null;
} & (
  | { status: "loading" | "signed-out" | "error"; profile: null }
  | { status: "signed-in"; profile: Profile }
);

type AuthContextValue = AuthState & {
  /** After "error": finish the login again without a new code. */
  retry: () => void;
  logOut: () => Promise<void>;
  /** After the person saved a new name. */
  setName: (name: string) => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

const signedOut: AuthState = {
  isSignedIn: false,
  status: "signed-out",
  profile: null,
};
const starting: AuthState = {
  isSignedIn: null,
  status: "loading",
  profile: null,
};
/** What the server sends, which does not know who is asking. */
const onServer = isFirebaseConfigured ? starting : signedOut;

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>(onServer);
  // Only the newest attempt may change the state, for example after a log out.
  const attempt = useRef(0);

  const refresh = useCallback(async () => {
    const current = ++attempt.current;
    const user = getFirebaseAuth().currentUser;
    if (!user) {
      setState(signedOut);
      return;
    }
    setState({ isSignedIn: true, status: "loading", profile: null });
    try {
      const profile = await completeLogin(user);
      if (current === attempt.current)
        setState({ isSignedIn: true, status: "signed-in", profile });
    } catch (error) {
      Sentry.captureException(error);
      if (current === attempt.current)
        setState({ isSignedIn: true, status: "error", profile: null });
    }
  }, []);

  useEffect(() => {
    if (!isFirebaseConfigured) return;
    return onAuthStateChanged(getFirebaseAuth(), () => void refresh());
  }, [refresh]);

  // The alerts on this phone follow whoever logs in on it.
  const profileId = state.profile?.id;
  useEffect(() => {
    if (profileId) void keepAlerts();
  }, [profileId]);

  const setName = useCallback((name: string) => {
    setState((old) =>
      old.profile ? { ...old, profile: { ...old.profile, name } } : old,
    );
  }, []);

  const value = useMemo(
    () => ({
      ...state,
      retry: () => void refresh(),
      logOut: async () => {
        // First, because the database only lets a person remove their own phone.
        await forgetDevice();
        await signOut(getFirebaseAuth());
      },
      setName,
    }),
    [state, refresh, setName],
  );

  return <AuthContext value={value}>{children}</AuthContext>;
}

const never = () => () => {};

export function useAuth(): AuthContextValue {
  const value = use(AuthContext);
  if (!value) throw new Error("useAuth needs AuthProvider above it");
  // A part of the page can start in the browser after this is known. It still has to begin
  // with what the server sent, or React throws that part away and reports an error.
  const hasStarted = useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
  return hasStarted ? value : { ...value, ...onServer };
}
