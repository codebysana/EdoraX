import { useEffect, useRef, useState, type ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { Audiobook, CourseOverview } from "@/lib/api-types";
import { audiobookId } from "@/lib/audiobooks";
import { planFor, planForAudiobook, size, type Plan } from "@/lib/downloads";
import type { Track } from "@/lib/listening";
import { bookFor } from "@/state/books";
import { downloads, useDownloads } from "@/state/downloads";
import { feel } from "@/state/feel";
import { player } from "@/state/player";
import { Icon, type IconName } from "./icon";
import { color, gutter } from "./theme";
import { Button, Link, Notice, ProgressBar, Rows, T } from "./ui";

const lessons = (count: number) => (count === 1 ? "1 lesson" : `${count} lessons`);

/** Everything about keeping one course on the phone: its size, its progress, stopping and deleting it. `above` is a row to share the list with. */
export function DownloadBox({ overview, offline, above }: { overview: CourseOverview; offline: boolean; above?: ReactNode }) {
  const [plan, setPlan] = useState<Plan | null>(null);
  useEffect(() => {
    let here = true;
    if (!offline) void bookFor(overview).then((book) => here && setPlan(planFor(overview, book.tracks)), () => undefined);
    return () => void (here = false);
  }, [overview, offline]);
  return (
    <Box
      id={overview.course.slug}
      plan={plan}
      offline={offline}
      above={above}
      holds={`${plan?.tracks.length ? "The audio, then the lesson text." : "The lesson text."} Videos, quizzes, puzzles and tutor calls still need the internet.`}
      stays="Your progress in the course stays."
      newer={(count) => `${lessons(count)} opened or changed since you downloaded it.`}
      note="What you read or hear offline does not mark a lesson as done."
    />
  );
}

/** The same for an audiobook. */
export function AudiobookDownload({ audiobook, tracks, offline }: { audiobook: Audiobook; tracks: Track[]; offline: boolean }) {
  return (
    <Box
      id={audiobookId(audiobook.slug)}
      plan={offline ? null : planForAudiobook(audiobook, tracks)}
      offline={offline}
      holds="Every chapter, to hear without internet."
      stays="Your place in the book stays."
      newer={(count) => `${count === 1 ? "1 chapter is" : `${count} chapters are`} new since you downloaded it.`}
    />
  );
}

/** `id` is what the download is kept under, and `plan` what it would hold: null until that is known. */
function Box({ id, plan, offline, above, holds, stays, newer, note }: { id: string; plan: Plan | null; offline: boolean; above?: ReactNode; holds: string; stays: string; newer: (count: number) => string; note?: string }) {
  const { ready, courses } = useDownloads();
  const [deleting, setDeleting] = useState(false);
  const item = courses[id];
  // The phone answers a download that ends while the learner looks on.
  const status = item?.status;
  const before = useRef(status);
  useEffect(() => {
    if (before.current === "downloading" && status === "saved") feel.done();
    before.current = status;
  }, [status]);
  if (!ready || (!item && !plan)) return above ? <Rows>{above}</Rows> : null;

  const part = (icon: IconName, tint: string, children: ReactNode) => (
    <Rows>
      {above}
      <View style={[styles.part, above ? styles.divided : null]}>
        <Icon name={icon} size={22} color={tint} />
        <View style={styles.words}>{children}</View>
      </View>
    </Rows>
  );
  if (!item) {
    return (
      <Rows>
        {above}
        <Pressable
          role="button"
          onPress={() => {
            feel.press();
            void downloads.start(plan!);
          }}
          style={({ pressed }) => [styles.part, above ? styles.divided : null, pressed && { backgroundColor: color.cobaltSoft }]}
        >
          <Icon name="download-outline" size={22} color={color.cobalt} />
          <View style={styles.words}>
            <T tone="label">Download, about {size(plan!.bytes)}</T>
            <T tone="small">{holds}</T>
          </View>
        </Pressable>
      </Rows>
    );
  }

  const { bytes, total } = item;
  const amount = `${size(bytes)} of ${size(total)}`;
  if (deleting) {
    return part(
      "trash-outline",
      color.danger,
      <>
        <T tone="label">Delete this download from your phone?</T>
        <T tone="small">{stays}</T>
        <View style={styles.row}>
          <Button
            style={styles.grow}
            kind="danger"
            label="Delete"
            onPress={() => {
              setDeleting(false);
              // Its files are about to go, so what plays from them stops first.
              if (player.get().book?.course === id) player.close();
              void downloads.remove(id);
            }}
          />
          <Button style={styles.grow} kind="quiet" label="Keep" onPress={() => setDeleting(false)} />
        </View>
      </>,
    );
  }
  if (status === "waiting" || status === "downloading") {
    return part(
      "download-outline",
      color.cobalt,
      <>
        <View style={styles.row}>
          <T tone="label" style={styles.grow}>
            {status === "waiting" ? "Waiting for another download" : `Downloading, ${amount}`}
          </T>
          <Link label="Stop" onPress={() => void downloads.stop(id)} />
        </View>
        <ProgressBar percent={(bytes / total) * 100} label={`Download: ${amount}`} />
        <T tone="small">Keep the app open. If it gets cut off, it carries on when you come back.</T>
      </>,
    );
  }
  if (status === "stopped" || status === "failed") {
    return part(
      "pause-circle-outline",
      color.muted,
      <>
        <T tone="label">Download not finished, {amount}</T>
        <ProgressBar percent={(bytes / total) * 100} label={`Download: ${amount}`} />
        {item.problem ? <Notice tone="error">{item.problem}</Notice> : <T tone="small">What has arrived is kept.</T>}
        <View style={styles.row}>
          <Button style={styles.grow} label="Carry on" onPress={() => downloads.resume(id)} />
          <Button style={styles.grow} kind="quiet" label="Delete" onPress={() => setDeleting(true)} />
        </View>
      </>,
    );
  }
  const fresh = plan ? downloads.newIn(plan) : 0;
  return part(
    "checkmark-circle",
    color.ok,
    <>
      <View style={styles.row}>
        <T tone="label" style={styles.grow}>
          On this phone, {size(total)}
        </T>
        <Link label="Delete" aria-label="Delete this download" onPress={() => setDeleting(true)} />
      </View>
      {fresh > 0 ? <T tone="small">{newer(fresh)}</T> : null}
      {fresh === 0 && item.without > 0 ? (
        <T tone="small">The text of {lessons(item.without)} is not here yet. Open the next lesson online, give the course a score if it asks, then get the rest.</T>
      ) : null}
      {note ? <T tone="small">{note}</T> : null}
      {offline ? null : fresh > 0 ? (
        <Button kind="quiet" label="Update" onPress={() => void downloads.start(plan!)} />
      ) : item.without > 0 ? (
        <Button kind="quiet" label="Get the rest" onPress={() => downloads.resume(id)} />
      ) : null}
    </>,
  );
}

const styles = StyleSheet.create({
  part: { flexDirection: "row", gap: 14, paddingHorizontal: gutter, paddingVertical: 14 },
  divided: { borderTopWidth: 1, borderTopColor: color.line },
  words: { flex: 1, gap: 6 },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  grow: { flex: 1 },
});
