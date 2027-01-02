import { describe, expect, it } from "vitest";
import { base64Url, GOOGLE_RETURN, googleStartUrl, readGoogleReturn } from "../src/lib/google";
import { signInReducer, signInStart } from "../src/lib/sign-in";

describe("Google sign-in", () => {
  it("starts on the website's own Google flow", () => {
    expect(googleStartUrl("https://x.test/api/v1", "abc")).toBe("https://x.test/api/v1/auth/google?app=abc");
  });

  it("writes proofs the way an address can carry them", () => {
    expect(base64Url("a+b/c9==")).toBe("a-b_c9");
  });

  it("reads the code it comes back with", () => {
    expect(readGoogleReturn(`${GOOGLE_RETURN}?code=abc-_1`)).toBe("abc-_1");
    expect(readGoogleReturn(`${GOOGLE_RETURN}?code=abc#`)).toBe("abc");
  });

  it("says nothing when the learner changed their mind", () => {
    expect(readGoogleReturn(`${GOOGLE_RETURN}?error=google-denied`)).toBeNull();
  });

  it.each(["google-no-account", "google-mfa", "google-unverified", "google-unavailable", "google-sso-required", "google-suspended", "google-failed", "google-something-new", ""])("explains %s on the sign-in screen", (reason) => {
    let error: unknown;
    try {
      readGoogleReturn(`${GOOGLE_RETURN}?error=${reason}`);
    } catch (caught) {
      error = caught;
    }
    const state = signInReducer(signInStart, { type: "failed", error });
    expect(state).toMatchObject({ step: "password", busy: false });
    expect(state.error).toBeTruthy();
  });
});
