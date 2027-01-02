import * as Crypto from "expo-crypto";
import * as WebBrowser from "expo-web-browser";
import { API_URL } from "@/lib/config";
import { base64Url, GOOGLE_RETURN, googleStartUrl, readGoogleReturn } from "@/lib/google";
import { session } from "./session";

/** Opens Google in the phone's browser and signs in with the answer. Does nothing when the learner closes it. */
export async function signInWithGoogle(): Promise<void> {
  const verifier = base64Url(btoa(String.fromCharCode(...Crypto.getRandomBytes(32))));
  const challenge = base64Url(await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, verifier, { encoding: Crypto.CryptoEncoding.BASE64 }));
  const result = await WebBrowser.openAuthSessionAsync(googleStartUrl(API_URL, challenge), GOOGLE_RETURN);
  const code = result.type === "success" ? readGoogleReturn(result.url) : null;
  if (code) await session.signInWithCode({ code, verifier });
}
