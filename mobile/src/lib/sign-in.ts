import { ApiError } from "./api";

// Signing in has more endings than "yes" and "no": a new device or an authenticator app asks for a code,
// and some accounts cannot use a password at all. This works out what the screen shows next.

export type SignInState = {
  step: "password" | "code";
  /** Why a code is needed. Set only on the code step. */
  codeFrom: "email" | "authenticator" | null;
  busy: boolean;
  error: string | null;
  /** Something the learner can do about the error. */
  help: "reset-password" | "verify-email" | "website" | null;
};

export type SignInEvent = { type: "submit" } | { type: "failed"; error: unknown } | { type: "back" } | { type: "edited" };

export const signInStart: SignInState = { step: "password", codeFrom: null, busy: false, error: null, help: null };

const failed = (state: SignInState, error: string, help: SignInState["help"] = null): SignInState => ({ ...state, busy: false, error, help });
const askForCode = (codeFrom: "email" | "authenticator"): SignInState => ({ step: "code", codeFrom, busy: false, error: null, help: null });

export function signInReducer(state: SignInState, event: SignInEvent): SignInState {
  switch (event.type) {
    case "submit":
      return { ...state, busy: true, error: null, help: null };
    case "edited":
      return state.error ? { ...state, error: null, help: null } : state;
    case "back":
      return signInStart;
    case "failed":
      return afterFailure(state, event.error);
  }
}

function afterFailure(state: SignInState, error: unknown): SignInState {
  if (!(error instanceof ApiError)) return failed(state, "Something went wrong. Try again.");
  switch (error.code) {
    case "MFA_REQUIRED":
      return askForCode("authenticator");
    case "DEVICE_CODE_REQUIRED":
      return askForCode("email");
    case "MFA_INVALID":
      return failed({ ...state, step: "code", codeFrom: "authenticator" }, "That code did not work. Enter the newest one from your app.");
    case "DEVICE_CODE_INVALID":
      return failed({ ...state, step: "code", codeFrom: "email" }, "That code is wrong or too old. Check the newest email from Edorax.");
    case "INVALID_CREDENTIALS":
      return failed(signInStart, "That email and password do not match. If you joined with Google, set a password first.", "reset-password");
    case "EMAIL_UNVERIFIED":
      return failed(signInStart, "Confirm your email first. Open the link Edorax sent you, then sign in here.", "verify-email");
    case "SSO_REQUIRED":
      return failed(signInStart, "Your organization uses company sign-in, which this app does not support yet. Use edorax.com for now.", "website");
    case "ACCOUNT_SUSPENDED":
      return failed(signInStart, "This account is paused. Contact Edorax support.");
    case "GOOGLE_NO_ACCOUNT":
      return failed(signInStart, error.message, "website");
    default:
      return failed(state, error.message);
  }
}
