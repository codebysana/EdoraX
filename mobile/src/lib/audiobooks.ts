import type { Audiobook } from "./api-types";
import type { ListenState, Track } from "./listening";
import type { Book } from "./player-store";

// Audiobooks: books made to be heard, apart from any course. They go through the same player and the same
// downloads as a course's recordings, under an id that no course can have.

/** What tells a book from a course, and what its cover needs besides the title. */
export type AudiobookMark = { slug: string; author: string; label: string };

/** The server only allows letters, digits and dashes in names, so a book never meets a course here. */
export const audiobookId = (slug: string) => `audiobook~${slug}`;

const LABELS: Record<string, string> = { TECH: "Tech", CLOUD_DEVOPS: "Cloud and DevOps", SOFT_SKILLS: "Soft skills" };
/** A category in the website's words. */
export const categoryLabel = (category: string) => LABELS[category] ?? "Audiobook";

export const markOf = (audiobook: Audiobook): AudiobookMark => ({ slug: audiobook.slug, author: audiobook.authorName, label: categoryLabel(audiobook.category) });

/** A book as the player knows it. The server gives its recordings as paths on the website. */
export function bookFromAudiobook(audiobook: Audiobook, origin: string): Book {
  const tracks = [...audiobook.tracks]
    .sort((a, b) => a.position - b.position)
    .map(({ id, title, durationSeconds, bytes, src }): Track => ({ chapter: id, title, module: "", minutes: durationSeconds / 60, src: src.startsWith("/") ? `${origin}${src}` : src, bytes, file: `${id}.mp3` }));
  return { course: audiobookId(audiobook.slug), title: audiobook.title, tracks, audiobook: markOf(audiobook) };
}

export type Heard = { started: boolean; finished: boolean; done: number; percent: number; minutesLeft: number };

/** How much of a book this learner has heard on this phone. */
export function heardSoFar(tracks: readonly Track[], state: ListenState | null): Heard {
  let done = 0;
  let heard = 0;
  let total = 0;
  for (const { chapter, minutes } of tracks) {
    const place = state?.tracks[chapter];
    total += minutes;
    if (place?.done) done += 1;
    heard += place?.done ? minutes : Math.min(minutes, (place?.p ?? 0) / 60);
  }
  const finished = tracks.length > 0 && done === tracks.length;
  return { started: heard > 0, finished, done, percent: total > 0 ? (heard / total) * 100 : 0, minutesLeft: finished ? 0 : total - heard };
}
