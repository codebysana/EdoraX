import { router } from "expo-router";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
import { splitTitle } from "@/lib/courses";
import { feel } from "@/state/feel";
import { player, usePlayer } from "@/state/player";
import { PlayingCover } from "./book-cover";
import { Icon } from "./icon";
import { color, touch } from "./theme";
import { T } from "./ui";

/** What is playing now, at the foot of a page. Tapping the title opens the full player. Paused, it can be put away. */
export function MiniPlayer() {
  const book = usePlayer((now) => now.book);
  const index = usePlayer((now) => now.index);
  const playing = usePlayer((now) => now.playing);
  const waiting = usePlayer((now) => now.waiting);
  const error = usePlayer((now) => now.error);
  const track = book?.tracks[index];
  if (!book || !track) return null;
  return (
    <View style={styles.bar}>
      <Heard />
      <Pressable role="button" aria-label={`Open the player: ${track.title}`} onPress={() => router.push("/player")} style={({ pressed }) => [styles.open, pressed && { opacity: 0.7 }]}>
        <PlayingCover book={book} height={46} />
        <View style={styles.title}>
        <T tone="label" numberOfLines={1} style={styles.light}>
          {track.title}
        </T>
        <T tone="small" numberOfLines={1} style={styles.soft}>
          {error ? "Could not play. Tap play to try again." : book.audiobook ? book.title : splitTitle(book.title).name}
        </T>
        </View>
      </Pressable>
      <Pressable role="button" aria-label={playing || waiting ? "Pause" : "Play"} onPress={() => (feel.press(), player.toggle())} style={({ pressed }) => [styles.button, pressed && { opacity: 0.6 }]}>
        {waiting ? <ActivityIndicator color="#FFFFFF" /> : <Icon name={playing ? "pause" : "play"} size={26} color="#FFFFFF" />}
      </Pressable>
      {playing || waiting ? null : (
        <Pressable role="button" aria-label="Put the player away" onPress={() => (feel.tick(), player.close())} style={({ pressed }) => [styles.button, styles.away, pressed && { opacity: 0.6 }]}>
          <Icon name="close" size={24} color={color.onInk} />
        </Pressable>
      )}
    </View>
  );
}

/** How far the chapter is. On its own, because it moves twice a second. */
function Heard() {
  const percent = usePlayer((now) => (now.duration > 0 ? Math.min(100, Math.round((now.position / now.duration) * 1000) / 10) : 0));
  return <View style={[styles.progress, { width: `${percent}%` }]} />;
}

const styles = StyleSheet.create({
  bar: { flexDirection: "row", alignItems: "center", backgroundColor: color.ink, minHeight: 64 },
  progress: { position: "absolute", top: 0, left: 0, height: 3, backgroundColor: color.marker },
  open: { flex: 1, flexDirection: "row", alignItems: "center", gap: 12, paddingLeft: 12, paddingVertical: 9 },
  title: { flex: 1 },
  button: { width: touch + 16, minHeight: 64, alignItems: "center", justifyContent: "center" },
  away: { width: touch, marginLeft: -8 },
  light: { color: "#FFFFFF" },
  soft: { color: color.onInk },
});
