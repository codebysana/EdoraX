import AsyncStorage from "@react-native-async-storage/async-storage";
import { router } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Switch, useWindowDimensions, View } from "react-native";
import { LiveDot } from "@/components/dot";
import { Icon } from "@/components/icon";
import { Screen } from "@/components/screen";
import { color, font, gutter, radius, touch } from "@/components/theme";
import { Notice, Row, Rows, Section, T } from "@/components/ui";
import { VERSION, WEB_URL } from "@/lib/config";
import { LARGE } from "@/lib/large-text";
import { hourLabel, readReminder, REMINDER_HOURS, REMINDER_OFF, type Reminder } from "@/lib/reminder";
import { useDownloads } from "@/state/downloads";
import { feel } from "@/state/feel";
import { clearDailyReminder, remindersWork, setDailyReminder } from "@/state/reminders";
import { api, session, useSession } from "@/state/session";
import { useLoad } from "@/state/use-load";

const go = <Icon name="chevron-forward" size={18} color={color.muted} />;
const open = (path: string) => void WebBrowser.openBrowserAsync(`${WEB_URL}${path}`);

export default function ProfileScreen() {
  const now = useSession();
  const [leaving, setLeaving] = useState(false);
  const [asking, setAsking] = useState(false);
  const { fontScale } = useWindowDimensions();
  const kept = Object.keys(useDownloads().courses).length;
  const { data, reload } = useLoad(api.dashboard, "you");
  if (now.status !== "signed-in") return null;

  return (
    <Screen inTabs onRefresh={reload}>
      <View style={styles.who}>
        <LiveDot size={76} mood="wave" />
        <View style={styles.grow}>
          <T tone="heading" beside={76 + 16}>
            {now.user.name || "You"}
          </T>
          <T tone="small">{now.user.email}</T>
        </View>
      </View>

      {data ? (
        <View style={[styles.numbers, fontScale >= LARGE && styles.under]}>
          <Stat value={data.habit.streakCount} words={data.habit.streakCount === 1 ? "day in a row" : "days in a row"} />
          <Stat value={data.overview.chaptersCompleted} words={data.overview.chaptersCompleted === 1 ? "chapter done" : "chapters done"} />
          {!data.gamification.hidden && data.gamification.level ? <Stat value={data.gamification.level.level} words="level" /> : null}
        </View>
      ) : null}

      <Rows>
        <Row title="Highlights and notes" text="Everything you marked in a lesson" front={<Icon name="bookmark" size={22} color={color.cobalt} />} end={go} onPress={() => router.push("/highlights")} />
        <Row title="Downloads" text={kept === 0 ? "Courses and audiobooks to use without internet" : `${kept} on this phone`} front={<Icon name="download-outline" size={22} color={color.cobalt} />} end={go} last onPress={() => router.push("/downloads")} />
      </Rows>

      {remindersWork ? <DailyReminder /> : null}

      <Rows>
        <Row title="Privacy" end={go} onPress={() => open("/legal/privacy")} />
        <Row title="Terms" end={go} onPress={() => open("/legal/terms")} />
        <Row
          role="button"
          title={leaving ? "Signing out" : asking ? "Sign out and delete your downloads?" : "Sign out"}
          text={leaving || kept === 0 ? undefined : asking ? "Tap again to go ahead" : "Also deletes your downloads from this phone"}
          disabled={leaving}
          last
          onPress={() => {
            // Downloads take long to get back, so one stray tap is not enough.
            if (kept > 0 && !asking) return setAsking(true);
            setLeaving(true);
            // The next person on this phone should not get this learner's reminder.
            if (remindersWork) void AsyncStorage.removeItem(REMINDER_KEY).then(clearDailyReminder).catch(() => undefined);
            void session.signOut();
          }}
        />
      </Rows>
      <T tone="small" style={styles.version}>
        Edorax {VERSION}
      </T>
    </Screen>
  );
}

/** A number with its words under it, or next to it when the letters are large. */
function Stat({ value, words }: { value: number; words: string }) {
  const { fontScale } = useWindowDimensions();
  return (
    <View style={fontScale >= LARGE ? styles.line : styles.grow}>
      <T style={styles.number}>{value}</T>
      <T tone="small">{words}</T>
    </View>
  );
}

const REMINDER_KEY = "edorax.reminder";

function DailyReminder() {
  const [reminder, setReminder] = useState<Reminder>(REMINDER_OFF);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    void AsyncStorage.getItem(REMINDER_KEY).then((raw) => setReminder(readReminder(raw)), () => undefined);
  }, []);

  async function change(next: Reminder) {
    feel.tick();
    const before = reminder;
    setReminder(next);
    setProblem(null);
    try {
      if (!next.on) await clearDailyReminder();
      else if (!(await setDailyReminder(next.hour))) {
        setReminder({ ...next, on: false });
        return setProblem("Your phone blocks reminders from Edorax. Allow notifications for it in the phone's settings.");
      }
      await AsyncStorage.setItem(REMINDER_KEY, JSON.stringify(next));
    } catch {
      setReminder(before);
      setProblem("The reminder could not be saved. Try again.");
    }
  }

  return (
    <Section title="Daily reminder">
      <View style={styles.row}>
        <View style={styles.grow}>
          <T style={{ color: color.muted }}>One a day, at the time you pick.</T>
        </View>
        <Switch accessibilityLabel="Daily reminder" value={reminder.on} onValueChange={(on) => void change({ ...reminder, on })} trackColor={{ true: color.cobalt, false: color.line }} thumbColor="#FFFFFF" />
      </View>
      {reminder.on ? (
        <View role="radiogroup" aria-label="Reminder time" style={styles.hours}>
          {REMINDER_HOURS.map((hour) => {
            const chosen = hour === reminder.hour;
            return (
              <Pressable key={hour} role="radio" aria-checked={chosen} onPress={() => void change({ on: true, hour })} style={[styles.hour, chosen && styles.hourOn]}>
                <T tone="label" style={chosen ? { color: "#FFFFFF" } : undefined}>
                  {hourLabel(hour)}
                </T>
              </Pressable>
            );
          })}
        </View>
      ) : null}
      {problem ? <Notice tone="error">{problem}</Notice> : null}
    </Section>
  );
}

const styles = StyleSheet.create({
  who: { flexDirection: "row", alignItems: "center", gap: 16 },
  numbers: { flexDirection: "row", gap: 12, marginHorizontal: -gutter, paddingHorizontal: gutter, paddingVertical: 18, backgroundColor: color.cobaltSoft },
  under: { flexDirection: "column", gap: 2 },
  line: { flexDirection: "row", alignItems: "baseline", gap: 10 },
  number: { fontFamily: font.heading, fontSize: 28, lineHeight: 36 },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  grow: { flex: 1 },
  hours: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  hour: { minHeight: touch, minWidth: 68, paddingHorizontal: 10, alignItems: "center", justifyContent: "center", borderRadius: radius, borderWidth: 1, borderColor: color.line },
  hourOn: { backgroundColor: color.cobalt, borderColor: color.cobalt },
  version: { textAlign: "center" },
});
