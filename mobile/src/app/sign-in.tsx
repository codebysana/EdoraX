import * as WebBrowser from "expo-web-browser";
import { useEffect, useReducer, useRef, useState, type ComponentRef, type ReactNode, type Ref } from "react";
import { Platform, ScrollView, StyleSheet, TextInput, View, type TextInputProps } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Dot } from "@/components/dot";
import { GoogleMark } from "@/components/google-mark";
import { AboveKeyboard, useKeyboard } from "@/components/keyboard";
import { color, font, radius, touch } from "@/components/theme";
import { Button, Link, Notice, T } from "@/components/ui";
import { Wordmark } from "@/components/wordmark";
import { WEB_URL } from "@/lib/config";
import { signInReducer, signInStart } from "@/lib/sign-in";
import { signInWithGoogle } from "@/state/google";
import { api, session, useSession } from "@/state/session";

// There is no "create an account" here on purpose. An app that makes accounts must also delete them inside
// the app, and must not lead to a purchase. New learners start on the website. Google sign-in keeps to that: the
// server refuses a Google address without an account.

export default function SignInScreen() {
  const [state, dispatch] = useReducer(signInReducer, signInStart);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [shown, setShown] = useState(false);
  const [reset, setReset] = useState<"idle" | "sending" | "sent">("idle");
  const [google, setGoogle] = useState<"hidden" | "ready" | "busy">("hidden");
  const now = useSession();
  const typing = useKeyboard() > 0;
  const passwordField = useRef<ComponentRef<typeof TextInput>>(null);
  const expired = now.status === "signed-out" && now.reason === "expired";
  const onCode = state.step === "code";
  const ready = email.includes("@") && password.length > 0 && (!onCode || code.trim().length >= 6);

  // Android only: Apple wants "Sign in with Apple" next to it on an iPhone.
  useEffect(() => {
    if (Platform.OS !== "android") return;
    api.providers().then(
      (answer) => setGoogle(answer.googleApp ? "ready" : "hidden"),
      // No answer, perhaps no internet yet. Trying says what is wrong; a missing button does not.
      () => setGoogle("ready"),
    );
  }, []);

  async function continueWithGoogle() {
    setGoogle("busy");
    dispatch({ type: "edited" });
    try {
      await signInWithGoogle();
    } catch (error) {
      dispatch({ type: "failed", error });
    }
    setGoogle("ready");
  }

  async function submit() {
    if (!ready || state.busy || google === "busy") return;
    dispatch({ type: "submit" });
    try {
      await session.signIn({ email: email.trim(), password, ...(onCode ? { code: code.trim() } : {}) });
    } catch (error) {
      dispatch({ type: "failed", error });
    }
  }

  async function sendReset() {
    setReset("sending");
    try {
      await api.resetPassword(email.trim());
      setReset("sent");
    } catch (error) {
      setReset("idle");
      dispatch({ type: "failed", error });
    }
  }

  const typed = (set: (value: string) => void) => (value: string) => {
    set(value);
    dispatch({ type: "edited" });
  };

  return (
    <SafeAreaView style={styles.page}>
      <AboveKeyboard>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.column}>
            <Wordmark height={30} />
            {/* Steps aside for the keyboard, so both fields and the button stay in view while typing. */}
            {typing ? null : (
              <View style={styles.brand}>
                <Dot mood="wave" size={104} />
                <T tone="display" style={styles.hello}>
                  {onCode ? "Enter your code" : "Pick up where you left off"}
                </T>
              </View>
            )}
            {expired && !onCode ? <Notice>You were signed out. Sign in again to carry on.</Notice> : null}

            {onCode ? (
              <>
                <T style={{ color: color.muted }}>
                  {state.codeFrom === "email" ? `This phone is new to Edorax, so we emailed a code to ${email.trim()}.` : "Open your authenticator app and enter the code it shows for Edorax."}
                </T>
                <Field label="Code" value={code} onChangeText={typed(setCode)} autoComplete="one-time-code" textContentType="oneTimeCode" autoCapitalize="none" autoCorrect={false} autoFocus onSubmitEditing={submit} returnKeyType="go" />
              </>
            ) : (
              <>
                {google === "hidden" || typing ? null : (
                  <>
                    <Button kind="quiet" label="Continue with Google" front={<GoogleMark />} busy={google === "busy"} disabled={state.busy} onPress={continueWithGoogle} />
                    <T tone="small" style={styles.or}>
                      or
                    </T>
                  </>
                )}
                <Field
                  label="Email"
                  value={email}
                  onChangeText={typed((value) => {
                    setEmail(value);
                    setReset("idle");
                  })}
                  autoComplete="email"
                  textContentType="username"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  returnKeyType="next"
                  submitBehavior="submit"
                  onSubmitEditing={() => passwordField.current?.focus()}
                />
                <Field ref={passwordField} label="Password" value={password} onChangeText={typed(setPassword)} autoComplete="current-password" textContentType="password" secureTextEntry={!shown} end={<Link quiet label={shown ? "Hide" : "Show"} aria-label={shown ? "Hide the password" : "Show the password"} onPress={() => setShown((now) => !now)} />} autoCapitalize="none" autoCorrect={false} returnKeyType="go" onSubmitEditing={submit} />
              </>
            )}

            {state.error ? <Notice tone="error">{state.error}</Notice> : null}
            <Button label={onCode ? "Confirm" : "Sign in"} onPress={submit} busy={state.busy} disabled={!ready} />

            {onCode ? (
              <Button
                kind="quiet"
                label="Back"
                onPress={() => {
                  setCode("");
                  dispatch({ type: "back" });
                }}
              />
            ) : reset === "sent" ? (
              <Notice>If {email.trim()} has an Edorax account, a link to set a password is on its way. Open it, then sign in here.</Notice>
            ) : (
              <>
                <Button kind="quiet" label="Forgot or never set a password" busy={reset === "sending"} disabled={!email.includes("@")} onPress={sendReset} />
                {google === "hidden" ? <T tone="small">Joined with Google? Enter your email and tap the button above to set a password.</T> : null}
              </>
            )}
            {state.help === "website" ? <Button kind="quiet" label="Open edorax.com" onPress={() => void WebBrowser.openBrowserAsync(`${WEB_URL}/login`)} /> : null}
          </View>
        </ScrollView>
      </AboveKeyboard>
    </SafeAreaView>
  );
}

function Field({ label, end, ref, ...props }: TextInputProps & { label: string; end?: ReactNode; ref?: Ref<ComponentRef<typeof TextInput>> }) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.field}>
      <View style={styles.labels}>
        <T tone="label">{label}</T>
        {end}
      </View>
      <View style={[styles.box, focused && styles.boxFocused]}>
        <TextInput {...props} ref={ref} aria-label={label} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} style={styles.input} selectionColor={color.cobalt} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.paper },
  content: { flexGrow: 1, alignItems: "center", padding: 24 },
  column: { width: "100%", maxWidth: 420, gap: 16, flexGrow: 1, justifyContent: "center" },
  brand: { gap: 12, marginTop: 28, marginBottom: 12 },
  hello: { fontSize: 30, lineHeight: 39 },
  or: { textAlign: "center" },
  field: { gap: 6 },
  labels: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  // The gap is on the box: Android puts its own, smaller one inside a text field.
  box: { borderRadius: radius, borderWidth: 1, borderColor: color.field, backgroundColor: color.card, paddingHorizontal: 12 },
  boxFocused: { borderColor: color.cobalt },
  input: { minHeight: touch, fontFamily: font.body, fontSize: 17, color: color.ink, outlineWidth: 0, outlineColor: "transparent" },
});
