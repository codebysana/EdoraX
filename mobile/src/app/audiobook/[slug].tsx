import { Stack, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import { BookCover } from "@/components/book-cover";
import { AudiobookDownload } from "@/components/download-box";
import { ListGhost } from "@/components/ghosts";
import { Icon } from "@/components/icon";
import { Screen } from "@/components/screen";
import { color, gutter, pageWidth, touch } from "@/components/theme";
import { Button, Empty, headingSize, Notice, ProgressBar, Rows, T } from "@/components/ui";
import { bookFromAudiobook, heardSoFar, markOf } from "@/lib/audiobooks";
import { WEB_URL } from "@/lib/config";
import { widestWord } from "@/lib/large-text";
import { clock, listenLength, resumeAt, resumeTarget, type ListenState } from "@/lib/listening";
import { audiobookFor, placeIn } from "@/state/books";
import { feel } from "@/state/feel";
import { player, usePlayer } from "@/state/player";
import { useSession } from "@/state/session";
import { useLoad } from "@/state/use-load";

export default function AudiobookScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { width, fontScale } = useWindowDimensions();
  const now = useSession();
  const active = usePlayer((now) => (now.book?.audiobook?.slug === slug ? (now.book.tracks[now.index]?.chapter ?? null) : null));
  const playing = usePlayer((now) => now.playing || now.waiting);
  const { data, error, busy, fresh, reload } = useLoad(async () => {
    const { data: audiobook, offline } = await audiobookFor(slug);
    return { audiobook, offline, saved: await placeIn(audiobook) };
  }, `audiobook.${slug}`);
  // The place moves while this page is open. The player saves it on each pause and each new chapter.
  const [moved, setMoved] = useState<ListenState | null>(null);
  const shown = data?.audiobook;
  useEffect(() => {
    let here = true;
    if (shown) void placeIn(shown).then((place) => here && setMoved(place));
    return () => void (here = false);
  }, [shown, active, playing]);

  if (!data) {
    return <Screen>{error ? <Empty title="Could not load the audiobook" text={error} mood="sleep" action={<Button label="Try again" onPress={reload} busy={busy} />} /> : <ListGhost label="Loading the audiobook" count={7} />}</Screen>;
  }
  const { audiobook } = data;
  const saved = moved ?? data.saved;
  const book = bookFromAudiobook(audiobook, WEB_URL);
  const offline = error !== null || (fresh && data.offline);
  const play = (chapter?: string) => {
    feel.press();
    if (now.status === "signed-in") void player.open(now.user.id, book, chapter);
  };
  const heard = heardSoFar(book.tracks, saved);
  const target = book.tracks[resumeTarget(book.tracks, saved).index];
  // A long word, or large letters: the title goes under the cover instead of beside it.
  const under = widestWord(book.title) * headingSize * fontScale > Math.min(width - 2 * gutter, pageWidth) - COVER - GAP;

  return (
    <Screen foot={active || !target ? undefined : <Button lines={1} icon="play" label={heard.finished ? "Listen again" : heard.started ? `Resume: ${target.title}` : "Start listening"} onPress={() => play()} />}>
      <Stack.Screen options={{ title: "" }} />
      <View style={[styles.head, under && styles.under]}>
        <BookCover {...markOf(audiobook)} title={audiobook.title} style={styles.cover} />
        <View style={[styles.words, !under && styles.grow]}>
          <T tone="heading" beside={under ? 0 : COVER + GAP}>
            {book.title}
          </T>
          <T tone="label">{audiobook.authorName}</T>
          <T tone="small">
            {book.tracks.length === 1 ? "1 chapter" : `${book.tracks.length} chapters`}, {listenLength(audiobook.totalSeconds / 60)}
          </T>
        </View>
      </View>
      {heard.started ? (
        <View style={styles.heard}>
          <ProgressBar percent={heard.percent} label={`${Math.round(heard.percent)}% heard`} />
          <T tone="small">{heard.finished ? "Finished. You heard every chapter." : `${listenLength(heard.minutesLeft)} left, ${heard.done} of ${book.tracks.length} chapters finished`}</T>
        </View>
      ) : null}
      {offline ? <Notice>No connection to Edorax. Chapters on your phone still play.</Notice> : null}
      {audiobook.description ? <T>{audiobook.description}</T> : null}
      <AudiobookDownload audiobook={audiobook} tracks={book.tracks} offline={offline} />
      <Rows>
        {book.tracks.map((track, index) => {
          const state = saved?.tracks[track.chapter];
          const on = track.chapter === active;
          const from = resumeAt(state);
          const length = `Chapter ${index + 1}, ${listenLength(track.minutes)}`;
          return (
            <Pressable
              key={track.chapter}
              role="button"
              aria-label={`Play ${track.title}`}
              onPress={() => play(track.chapter)}
              style={({ pressed }) => [styles.track, index > 0 && styles.divided, on && styles.on, pressed && styles.on]}
            >
              <Icon name={on ? "volume-high" : state?.done ? "checkmark-circle" : "play-circle-outline"} size={24} color={color.cobalt} />
              <View style={styles.grow}>
                <T tone="label">{track.title}</T>
                <T tone="small">{on ? (playing ? "Playing now" : "Paused") : from > 0 ? `${length}, stopped at ${clock(from)}` : length}</T>
              </View>
            </Pressable>
          );
        })}
      </Rows>
    </Screen>
  );
}

const COVER = 128;
const GAP = 16;

const styles = StyleSheet.create({
  head: { flexDirection: "row", alignItems: "center", gap: GAP },
  under: { flexDirection: "column", alignItems: "flex-start" },
  cover: { width: COVER },
  words: { gap: 6 },
  grow: { flex: 1 },
  heard: { gap: 8 },
  track: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: touch + 12, paddingHorizontal: gutter, paddingVertical: 10 },
  divided: { borderTopWidth: 1, borderTopColor: color.line },
  on: { backgroundColor: color.cobaltSoft },
});
