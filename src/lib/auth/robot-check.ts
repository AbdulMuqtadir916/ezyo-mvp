import { RecaptchaVerifier, type Auth } from "firebase/auth";

/** Google's script puts it on the window. Firebase has no type for it. */
type Recaptcha = { grecaptcha?: { reset: (widget: number) => void } };

/**
 * Google's check before an SMS goes out. Sometimes it shows a puzzle, which lies over
 * everything, whatever page is open by then.
 */
export function startRobotCheck(auth: Auth, parent: HTMLElement) {
  // Firebase needs a new element for every check, so a second SMS works too.
  const box = parent.appendChild(document.createElement("div"));
  let isPassed = false;
  const verifier = new RecaptchaVerifier(auth, box, {
    size: "invisible",
    callback: () => {
      isPassed = true;
    },
  });

  return {
    verifier,
    /** After Firebase answered, whatever it said. */
    end() {
      verifier.clear();
      box.remove();
    },
    /**
     * When the person leaves: closes the puzzle, also one that is still on its way. False
     * once the check is passed. Then the SMS goes out, and there is nothing to stop.
     */
    stop(): boolean {
      if (isPassed) return false;
      // Asked for before clear(), after which it refuses. It can still be loading.
      const widget = verifier.render();
      verifier.clear();
      widget
        .then((id) => (window as Recaptcha).grecaptcha?.reset(id))
        // The check did not load, so there is no puzzle either.
        .catch(() => {})
        // Google refuses to reset a check whose element is gone.
        .finally(() => box.remove());
      return true;
    },
  };
}
