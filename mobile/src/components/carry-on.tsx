import AsyncStorage from "@react-native-async-storage/async-storage";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { listenLength, readLastHeard, type LastHeard } from "@/lib/listening";
import { lastHeardKey } from "@/lib/player-store";
import { playAudiobook, playCourse } from "@/state/books";
import { feel } from "@/state/feel";
import { usePlayer } from "@/state/player";
import { useSession } from "@/state/session";
import { PlayingCover } from "./book-cover";
import { Icon } from "./icon";
import { Fill, Press } from "./motion";
import { color, radius } from "./theme";
import { T } from "./ui";

/** One tap back into what the learner was listening to. Gone while something is in the player. */
export function CarryOnListening() {
  const now = useSession();
  const userId = now.status === "signed-in" ? now.user.id : null;
  const book = usePlayer((now) => now.book);
  const [last, setLast] = useState<LastHeard | null>(null);
  const [starting, setStarting] = useState(false);
  useFocusEffect(
    useCallback(() => {
      let here = true;
      if (userId && !book) void AsyncStorage.getItem(lastHeardKey(userId)).then((raw) => here && setLast(readLastHeard(raw)), () => undefined);
      return () => void (here = false);
    }, [userId, book]),
  );
  if (!last || book) return null;

  const left = Math.max(60, last.duration - last.position);
  async function play({ course, audiobook }: LastHeard) {
    feel.press();
    setStarting(true);
    const started = await (audiobook ? playAudiobook(audiobook.slug) : playCourse(course)).catch(() => false);
    setStarting(false);
    // Its page says what is wrong, for example that there is no connection.
    if (!started) router.push(audiobook ? { pathname: "/audiobook/[slug]", params: { slug: audiobook.slug } } : { pathname: "/course/[slug]/listen", params: { slug: course } });
  }
  return (
    <Press role="button" aria-label={`Carry on listening: ${last.title}, ${last.courseTitle}`} disabled={starting} onPress={() => void play(last)} style={styles.card}>
      <PlayingCover book={{ ...last, title: last.courseTitle }} height={COVER} />
      <View style={styles.words}>
        <T tone="small" style={styles.soft}>
          {last.position > 0 ? `Carry on listening, ${listenLength(left / 60)} left` : `Next to listen to, ${listenLength(left / 60)}`}
        </T>
        <T tone="label" beside={COVER + PLAY + 2 * GAP + 2 * EDGE} numberOfLines={2} style={styles.light}>
          {last.title}
        </T>
        {last.position > 0 ? <Fill percent={(last.position / last.duration) * 100} ground={color.track} fill={color.marker} height={4} /> : null}
      </View>
      <View style={styles.play}>{starting ? <ActivityIndicator color={color.ink} /> : <Icon name="play" size={22} color={color.ink} />}</View>
    </Press>
  );
}

const COVER = 64;
const PLAY = 46;
const GAP = 14;
const EDGE = 12;

const styles = StyleSheet.create({
  card: { flexDirection: "row", alignItems: "center", gap: GAP, padding: EDGE, borderRadius: radius, backgroundColor: color.ink },
  words: { flex: 1, gap: 4 },
  light: { color: "#FFFFFF" },
  soft: { color: color.onInk, fontSize: 13, lineHeight: 18 },
  play: { width: PLAY, height: PLAY, borderRadius: PLAY / 2, alignItems: "center", justifyContent: "center", backgroundColor: color.marker },
});
