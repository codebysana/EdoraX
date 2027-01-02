import { ApiError } from "./api";

// Google sign-in runs in the phone's own browser, on the website's Google flow. It comes back to the app's own
// address with a one-time code, or with the reason it did not work.

/** Where the browser comes back to. The server sends it: server/src/services/auth/app-sign-in.ts. */
export const GOOGLE_RETURN = "edorax://sign-in";

/** The app shows this to the server as `app`; the code that comes back works only with the verifier behind it. */
export const googleStartUrl = (apiUrl: string, challenge: string) => `${apiUrl}/auth/google?app=${challenge}`;

export const base64Url = (base64: string) => base64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

const refused = (code: string, message: string) => new ApiError(message, 403, code);

function reasonFor(error: string | null): ApiError {
  switch (error) {
    case "google-no-account":
      return refused("GOOGLE_NO_ACCOUNT", "No Edorax account uses that Google address. Pick another one, or join on edorax.com first.");
    case "google-mfa":
      return refused("GOOGLE_MFA", "This account uses an authenticator code. Sign in with your email, password and the code.");
    case "google-unverified":
      return refused("GOOGLE_UNVERIFIED", "Google has not confirmed that email address. Use another Google account, or your email.");
    case "google-unavailable":
      return refused("GOOGLE_UNAVAILABLE", "Google sign-in is not available right now. Use your email instead.");
    case "google-sso-required":
      return refused("SSO_REQUIRED", "");
    case "google-suspended":
      return refused("ACCOUNT_SUSPENDED", "");
    default:
      return refused("GOOGLE_FAILED", "Google sign-in did not finish. Try again.");
  }
}

/** The one-time code, or null when the learner changed their mind. Throws what the sign-in screen can explain. */
export function readGoogleReturn(url: string): string | null {
  const params = new URLSearchParams(url.split("?")[1]?.split("#")[0] ?? "");
  const code = params.get("code");
  if (code) return code;
  if (params.get("error") === "google-denied") return null;
  throw reasonFor(params.get("error"));
}
