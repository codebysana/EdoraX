import { describe, expect, it } from "vitest";
import { ApiError } from "../src/lib/api";
import { signInReducer, signInStart, type SignInState } from "../src/lib/sign-in";

const answer = (code: string, status = 403) => new ApiError(`server says ${code}`, status, code);
const fail = (code: string, state: SignInState = signInStart) =>
  signInReducer(signInReducer(state, { type: "submit" }), { type: "failed", error: answer(code) });

describe("signing in", () => {
  it("is busy while the server is asked, and clears the last error", () => {
    const state = signInReducer(fail("INVALID_CREDENTIALS"), { type: "submit" });
    expect(state).toMatchObject({ busy: true, error: null, help: null });
  });

  it("asks for a code when the account needs one", () => {
    expect(fail("MFA_REQUIRED")).toMatchObject({ step: "code", codeFrom: "authenticator", busy: false, error: null });
    expect(fail("DEVICE_CODE_REQUIRED")).toMatchObject({ step: "code", codeFrom: "email", busy: false, error: null });
  });

  it("stays on the code step after a wrong code", () => {
    const wrong = fail("DEVICE_CODE_INVALID", fail("DEVICE_CODE_REQUIRED"));
    expect(wrong).toMatchObject({ step: "code", codeFrom: "email", busy: false });
    expect(wrong.error).toMatch(/newest email/);
    expect(fail("MFA_INVALID", fail("MFA_REQUIRED"))).toMatchObject({ step: "code", codeFrom: "authenticator" });
  });

  it("points a Google learner without a password to setting one", () => {
    expect(fail("INVALID_CREDENTIALS")).toMatchObject({ step: "password", help: "reset-password" });
  });

  it.each([
    ["EMAIL_UNVERIFIED", "verify-email"],
    ["SSO_REQUIRED", "website"],
    ["GOOGLE_NO_ACCOUNT", "website"],
    ["ACCOUNT_SUSPENDED", null],
  ])("explains %s on the password step", (code, help) => {
    const state = fail(code);
    expect(state).toMatchObject({ step: "password", help, busy: false });
    expect(state.error).toBeTruthy();
  });

  it("keeps the code step when the phone is offline, so the code can be sent again", () => {
    const state = signInReducer(fail("MFA_REQUIRED"), { type: "failed", error: new ApiError("You seem to be offline.", 0, "OFFLINE") });
    expect(state).toMatchObject({ step: "code", error: "You seem to be offline." });
  });

  it("goes back to the start and drops the error as soon as the learner types", () => {
    expect(signInReducer(fail("MFA_REQUIRED"), { type: "back" })).toEqual(signInStart);
    expect(signInReducer(fail("INVALID_CREDENTIALS"), { type: "edited" })).toMatchObject({ error: null, help: null });
  });
});
