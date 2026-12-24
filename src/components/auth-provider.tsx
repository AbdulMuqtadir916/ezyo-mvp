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
  type ReactNode,
} from "react";
import { forgetDevice, keepAlerts } from "@/lib/alerts";
import { completeLogin, type Profile } from "@/lib/auth/complete-login";
import { getFirebaseAuth, isFirebaseConfigured } from "@/lib/firebase/client";

type AuthState =
  | { status: "loading" | "signed-out" | "error"; profile: null }
  | { status: "signed-in"; profile: Profile };

type AuthContextValue = AuthState & {
  /** After "error": finish the login again without a new code. */
  retry: () => void;
  logOut: () => Promise<void>;
  /** After the person saved a new name. */
  setName: (name: string) => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

const signedOut: AuthState = { status: "signed-out", profile: null };

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>(
    isFirebaseConfigured ? { status: "loading", profile: null } : signedOut,
  );
  // Only the newest attempt may change the state, for example after a log out.
  const attempt = useRef(0);

  const refresh = useCallback(async () => {
    const current = ++attempt.current;
    const user = getFirebaseAuth().currentUser;
    if (!user) {
      setState(signedOut);
      return;
    }
    setState({ status: "loading", profile: null });
    try {
      const profile = await completeLogin(user);
      if (current === attempt.current)
        setState({ status: "signed-in", profile });
    } catch (error) {
      Sentry.captureException(error);
      if (current === attempt.current)
        setState({ status: "error", profile: null });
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

export function useAuth() {
  const value = use(AuthContext);
  if (!value) throw new Error("useAuth needs AuthProvider above it");
  return value;
}
