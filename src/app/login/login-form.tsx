"use client";

import * as Sentry from "@sentry/nextjs";
import { signInWithPhoneNumber, type ConfirmationResult } from "firebase/auth";
import { CircleAlert } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useAuth } from "@/components/auth-provider";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { PhoneInput } from "@/components/ui/phone-input";
import { landingPage } from "@/lib/auth/landing-page";
import { describeLoginError } from "@/lib/auth/login-errors";
import { startRobotCheck } from "@/lib/auth/robot-check";
import { checkoutOf, orderFrom } from "@/lib/customer/on-the-way";
import { saveName } from "@/lib/customer/profile";
import { getFirebaseAuth, isFirebaseConfigured } from "@/lib/firebase/client";
import { goBack } from "@/lib/go-back";
import { toInternationalPhone } from "@/lib/phone";
import { useChange } from "@/lib/use-change";

const RESEND_AFTER_SECONDS = 30;

type SentCode = { phone: string; confirmation: ConfirmationResult };

export function LoginForm() {
  const router = useRouter();
  const { status, profile, retry, logOut } = useAuth();
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState<SentCode | null>(null);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState<"sending" | "checking" | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const recaptchaBox = useRef<HTMLDivElement>(null);
  const stopCheck = useRef<() => void>(undefined);

  useEffect(() => {
    // Someone new says their name first.
    if (!profile?.name) return;
    const orderAt = orderFrom(window.location.search);
    const start = landingPage(profile);
    if (orderAt) router.replace(checkoutOf(orderAt));
    // A customer looked around before signing in, and goes on right there.
    else if (start !== "/" || !goBack("/login")) router.replace(start);
  }, [profile, router]);

  useEffect(() => {
    if (secondsLeft === 0) return;
    const timer = setTimeout(() => setSecondsLeft(secondsLeft - 1), 1000);
    return () => clearTimeout(timer);
  }, [secondsLeft]);

  // Google's puzzle would come up over the next page. Next.js keeps this one as it is, so
  // the button would also still be waiting when the person comes back.
  useEffect(
    () => () => {
      stopCheck.current?.();
      stopCheck.current = undefined;
    },
    [],
  );

  function showError(reason: unknown) {
    const { message, unexpected } = describeLoginError(reason);
    if (unexpected) Sentry.captureException(reason);
    setError(message);
  }

  async function sendCode(to: string) {
    if (!recaptchaBox.current) return;
    if (!isFirebaseConfigured) {
      setError("Sign-in is not set up on this computer.");
      return;
    }
    setBusy("sending");
    setError(undefined);
    let check: ReturnType<typeof startRobotCheck> | undefined;
    let isStopped = false;
    try {
      const auth = getFirebaseAuth();
      const started = startRobotCheck(auth, recaptchaBox.current);
      check = started;
      stopCheck.current = () => {
        isStopped = started.stop();
        if (isStopped) setBusy(null);
      };
      const confirmation = await signInWithPhoneNumber(
        auth,
        to,
        started.verifier,
      );
      setSent({ phone: to, confirmation });
      setCode("");
      setSecondsLeft(RESEND_AFTER_SECONDS);
    } catch (reason) {
      if (!isStopped) showError(reason);
    } finally {
      if (!isStopped) {
        stopCheck.current = undefined;
        check?.end();
        setBusy(null);
      }
    }
  }

  function submitPhone(event: FormEvent) {
    event.preventDefault();
    const to = toInternationalPhone(phone);
    if (!to) {
      setError("Enter a valid mobile number, such as 98765 43210.");
      return;
    }
    void sendCode(to);
  }

  async function submitCode(event: FormEvent) {
    event.preventDefault();
    if (!sent) return;
    if (!/^\d{6}$/.test(code)) {
      setError("Enter the 6-digit code.");
      return;
    }
    setBusy("checking");
    setError(undefined);
    try {
      await sent.confirmation.confirm(code);
      // AuthProvider takes over. Next.js keeps this page's state, so clear it.
      setSent(null);
      setPhone("");
      setCode("");
      setSecondsLeft(0);
    } catch (reason) {
      showError(reason);
    } finally {
      setBusy(null);
    }
  }

  if (profile && !profile.name) return <NameForm profileId={profile.id} />;

  if (status === "loading" || status === "signed-in") {
    return (
      <div className="flex flex-col gap-6">
        <p role="status" className="sr-only">
          Loading
        </p>
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-13 rounded-md" />
        <Skeleton className="h-14" />
      </div>
    );
  }

  if (status === "error") {
    return (
      <EmptyState
        icon={CircleAlert}
        title="We could not finish signing you in"
        subtitle="Your number is confirmed. Check your internet connection and try again."
        action={
          <div className="flex flex-col gap-3">
            <Button onClick={retry}>Try again</Button>
            <Button variant="tertiary" onClick={() => void logOut()}>
              Use another number
            </Button>
          </div>
        }
      />
    );
  }

  return (
    <>
      {sent ? (
        <form noValidate onSubmit={submitCode} className="flex flex-col gap-6">
          <div className="flex flex-col gap-2">
            <h2 className="text-heading-xl">Enter the code</h2>
            <p className="text-body-md text-fg-secondary">
              We sent a 6-digit code to {sent.phone}.
            </p>
          </div>
          <Input
            key="code"
            label="6-digit code"
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            autoFocus
            value={code}
            onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))}
            error={error}
          />
          <Button type="submit" size="xl" loading={busy === "checking"}>
            Sign in
          </Button>
          <div className="flex flex-col gap-2">
            <Button
              variant="tertiary"
              disabled={secondsLeft > 0 || busy !== null}
              onClick={() => void sendCode(sent.phone)}
            >
              {secondsLeft > 0
                ? `Send a new code in ${secondsLeft}s`
                : "Send a new code"}
            </Button>
            <Button
              variant="tertiary"
              disabled={busy !== null}
              onClick={() => {
                setSent(null);
                setError(undefined);
              }}
            >
              Change number
            </Button>
          </div>
        </form>
      ) : (
        <form noValidate onSubmit={submitPhone} className="flex flex-col gap-6">
          <div className="flex flex-col gap-2">
            <h2 className="text-heading-xl">What is your mobile number?</h2>
            <p className="text-body-md text-fg-secondary">
              We will send you a code by SMS.
            </p>
          </div>
          <PhoneInput
            key="phone"
            label="Mobile number"
            name="phone"
            value={phone}
            onChange={setPhone}
            error={error}
          />
          <Button type="submit" size="xl" loading={busy === "sending"}>
            Send code
          </Button>
        </form>
      )}
      <div ref={recaptchaBox} />
    </>
  );
}

/** The last step for someone new. The page moves on by itself once there is a name. */
function NameForm({ profileId }: { profileId: string }) {
  const { setName } = useAuth();
  const [text, setText] = useState("");
  const [isChecked, setChecked] = useState(false);
  const { running, failure, run } = useChange();
  const name = text.trim();

  function submit(event: FormEvent) {
    event.preventDefault();
    setChecked(true);
    if (!name) return;
    void run("name", async () => {
      await saveName(profileId, name);
      setName(name);
    });
  }

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h2 className="text-heading-xl">What is your name?</h2>
        <p className="text-body-md text-fg-secondary">
          Shops see it with your order.
        </p>
      </div>
      <Input
        label="Your name"
        name="name"
        autoComplete="name"
        maxLength={60}
        autoFocus
        value={text}
        onChange={(event) => setText(event.target.value)}
        error={isChecked && !name ? "Enter your name." : failure}
      />
      <Button type="submit" size="xl" loading={running !== undefined}>
        Continue
      </Button>
    </form>
  );
}
