import { router } from "expo-router";
import { useState } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import { BookCover } from "@/components/book-cover";
import { BookRow } from "@/components/book-row";
import { CarryOnListening } from "@/components/carry-on";
import { CourseRow } from "@/components/course-row";
import { Cover } from "@/components/cover";
import { GridGhost } from "@/components/ghosts";
import { Press } from "@/components/motion";
import { PageTabs } from "@/components/page-tabs";
import { SavedCourses } from "@/components/saved-courses";
import { Screen } from "@/components/screen";
import { gutter, pageWidth } from "@/components/theme";
import { Button, Empty, Rows, Stale, T } from "@/components/ui";
import type { Audiobook, DashboardCourse } from "@/lib/api-types";
import { markOf, type Heard } from "@/lib/audiobooks";
import { openCourses, splitTitle, stateLabel } from "@/lib/courses";
import { LARGE } from "@/lib/large-text";
import { listenLength } from "@/lib/listening";
import { hasAudio, heardOf } from "@/state/books";
import { api } from "@/state/session";
import { useLoad } from "@/state/use-load";

const SHELVES = [
  { id: "audiobooks", label: "Audiobooks" },
  { id: "courses", label: "Courses" },
] as const;

async function allAudiobooks() {
  const { audiobooks } = await api.audiobooks();
  return Promise.all(audiobooks.map(async (audiobook) => ({ audiobook, heard: await heardOf(audiobook) })));
}

async function coursesWithAudio() {
  const courses = openCourses((await api.dashboard()).courses);
  const audio = await Promise.all(courses.map((course) => hasAudio(course.slug)));
  return courses.filter((_, index) => audio[index]);
}

export default function ListenScreen() {
  const [shelf, setShelf] = useState<(typeof SHELVES)[number]["id"]>("audiobooks");
  const books = useLoad(allAudiobooks, "audiobooks");
  const courses = useLoad(coursesWithAudio, "listen");
  const { data, error, busy, reload } = shelf === "audiobooks" ? books : courses;
  const saved = <SavedCourses title="On this phone" show={shelf === "audiobooks" ? "audiobooks" : "course-audio"} />;

  return (
    <Screen inTabs onRefresh={reload}>
      <T tone="display">Listen</T>
      <CarryOnListening />
      <PageTabs label="What to listen to" tabs={SHELVES} now={shelf} onPick={setShelf} />
      {data ? <Stale error={error} onRetry={reload} /> : null}
      {error ? saved : null}
      {!data ? (
        error ? (
          <Empty title={shelf === "audiobooks" ? "Could not load the audiobooks" : "Could not load your audio"} text={error} mood="sleep" action={<Button label="Try again" onPress={reload} busy={busy} />} />
        ) : (
          <GridGhost label="Looking for audio" />
        )
      ) : shelf === "audiobooks" ? (
        <Audiobooks items={books.data ?? []} />
      ) : (
        <Courses items={courses.data ?? []} />
      )}
    </Screen>
  );
}

function Audiobooks({ items }: { items: { audiobook: Audiobook; heard: Heard }[] }) {
  const { width, fontScale } = useWindowDimensions();
  const open = (slug: string) => router.push({ pathname: "/audiobook/[slug]", params: { slug } });
  if (items.length === 0) return <Empty title="No audiobooks yet" text="New ones show up here." mood="sleep" />;
  const length = ({ audiobook, heard }: (typeof items)[number]) => (heard.finished ? "Finished" : heard.started ? `${listenLength(heard.minutesLeft)} left` : listenLength(audiobook.totalSeconds / 60));
  if (fontScale >= LARGE) {
    return (
      <Rows>
        {items.map((item, index) => (
          <BookRow key={item.audiobook.slug} mark={markOf(item.audiobook)} title={item.audiobook.title} text={`${item.audiobook.authorName}, ${length(item)}`} last={index === items.length - 1} onPress={() => open(item.audiobook.slug)} />
        ))}
      </Rows>
    );
  }
  return (
    <View style={styles.list}>
      {items.map((item) => (
        <Press key={item.audiobook.slug} role="link" onPress={() => open(item.audiobook.slug)} outer={styles.half} style={styles.gap}>
          <BookCover {...markOf(item.audiobook)} title={item.audiobook.title} />
          <View>
            <T tone="label" beside={Math.min(width - 2 * gutter, pageWidth) * (1 - HALF)} numberOfLines={2}>
              {item.audiobook.title}
            </T>
            <T tone="small" numberOfLines={1}>
              {item.audiobook.authorName}
            </T>
            <T tone="small">{length(item)}</T>
          </View>
        </Press>
      ))}
    </View>
  );
}

function Courses({ items }: { items: DashboardCourse[] }) {
  const { width, fontScale } = useWindowDimensions();
  const open = (slug: string) => router.push({ pathname: "/course/[slug]/listen", params: { slug } });
  if (items.length === 0) return <Empty title="Nothing to listen to yet" text="Courses with a recording show up here." mood="sleep" />;
  if (fontScale >= LARGE) {
    return (
      <Rows>
        {items.map((course, index) => (
          <CourseRow key={course.id} title={course.title} coverUrl={course.coverUrl} slug={course.slug} text={stateLabel(course)} last={index === items.length - 1} onPress={() => open(course.slug)} />
        ))}
      </Rows>
    );
  }
  return (
    <View style={styles.list}>
      {items.map((course) => (
        <Press key={course.id} role="link" onPress={() => open(course.slug)} outer={styles.half} style={styles.gap}>
          <Cover url={course.coverUrl} slug={course.slug} ratio={1} />
          <View>
            <T tone="label" beside={Math.min(width - 2 * gutter, pageWidth) * (1 - HALF)} numberOfLines={2}>
              {splitTitle(course.title).name}
            </T>
            <T tone="small">{stateLabel(course)}</T>
          </View>
        </Press>
      ))}
    </View>
  );
}

/** How much of the page one of two side by side takes. */
const HALF = 0.475;

const styles = StyleSheet.create({
  list: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 24 },
  half: { width: `${HALF * 100}%` },
  gap: { gap: 8 },
});
