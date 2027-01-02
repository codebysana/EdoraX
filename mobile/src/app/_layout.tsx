import { DMSans_400Regular } from "@expo-google-fonts/dm-sans/400Regular";
import { DMSans_500Medium } from "@expo-google-fonts/dm-sans/500Medium";
import { DMSans_700Bold } from "@expo-google-fonts/dm-sans/700Bold";
import { Unbounded_700Bold } from "@expo-google-fonts/unbounded/700Bold";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { color, font } from "@/components/theme";
import { downloads } from "@/state/downloads";
import { lastSeen } from "@/state/last-seen";
import { player } from "@/state/player";
import { session, useSession } from "@/state/session";

void SplashScreen.preventAutoHideAsync();
void session.restore();

/** What shows when a screen breaks, instead of an empty app. */
export { Broken as ErrorBoundary } from "@/components/broken";

export default function RootLayout() {
  const [fontsLoaded, fontsFailed] = useFonts({ DMSans_400Regular, DMSans_500Medium, DMSans_700Bold, Unbounded_700Bold });
  const now = useSession();
  const { status } = now;
  const left = now.status === "signed-out" && now.reason === "left";
  const userId = now.status === "signed-in" ? now.user.id : null;
  const ready = (fontsLoaded || fontsFailed) && status !== "loading";

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);
  // One learner's audio, downloads and saved pages never carry on for the next. Downloads only go when the learner
  // signs out: a session also ends by itself, and they take long to get back.
  useEffect(() => {
    if (status === "signed-out") {
      player.close();
      void lastSeen.clear();
    }
    const change = userId ? downloads.open(userId) : left ? downloads.clear() : status === "signed-out" ? downloads.putAway() : null;
    change?.catch(() => undefined);
  }, [status, userId, left]);

  if (!ready) return null;
  return (
    <>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: color.paper },
          headerShadowVisible: false,
          headerTintColor: color.ink,
          headerTitleStyle: { fontFamily: font.bold, color: color.ink },
          headerBackButtonDisplayMode: "minimal",
          contentStyle: { backgroundColor: color.paper },
        }}
      >
        <Stack.Protected guard={status === "signed-in"}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false, title: "Edorax" }} />
          <Stack.Screen name="course/[slug]/index" options={{ title: "" }} />
          <Stack.Screen name="course/[slug]/listen" options={{ title: "" }} />
          <Stack.Screen name="audiobook/[slug]" options={{ title: "" }} />
          <Stack.Screen name="highlights" options={{ title: "Highlights" }} />
          <Stack.Screen name="downloads" options={{ title: "Downloads" }} />
          <Stack.Screen name="activity" options={{ title: "" }} />
          <Stack.Screen name="lesson/[course]/[chapter]" options={{ headerShown: false, title: "Lesson" }} />
          <Stack.Screen name="player" options={{ presentation: "modal", title: "Now playing", headerStyle: { backgroundColor: color.ink }, headerTintColor: "#FFFFFF", headerTitleStyle: { fontFamily: font.bold, color: "#FFFFFF" }, contentStyle: { backgroundColor: color.ink } }} />
        </Stack.Protected>
        <Stack.Protected guard={status === "signed-out"}>
          <Stack.Screen name="sign-in" options={{ headerShown: false, title: "Sign in" }} />
        </Stack.Protected>
        {/* A bad link can be opened signed in or signed out. Last on purpose: the first screen that is allowed is where signing in or out lands. */}
        <Stack.Screen name="+not-found" options={{ title: "Page not found" }} />
      </Stack>
    </>
  );
}
