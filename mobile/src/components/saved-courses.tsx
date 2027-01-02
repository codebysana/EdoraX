import { router } from "expo-router";
import { size, type Download } from "@/lib/downloads";
import { useDownloads } from "@/state/downloads";
import { BookRow } from "./book-row";
import { CourseRow } from "./course-row";
import { Rows, Section } from "./ui";

function words({ status, bytes, total }: Download): string {
  if (status === "saved") return size(total);
  if (status === "waiting") return "Waiting for another download";
  return `${status === "downloading" ? "Downloading" : "Not finished"}, ${size(bytes)} of ${size(total)}`;
}

/** The courses and audiobooks kept on this phone, or only what the Listen tab shows. Nothing here asks the server, so it works without internet. */
export function SavedCourses({ title, show }: { title?: string; show?: "course-audio" | "audiobooks" }) {
  const items = Object.values(useDownloads().courses).filter(({ audiobook, recordings }) => !show || (show === "audiobooks" ? audiobook : !audiobook && recordings > 0));
  if (items.length === 0) return null;
  const rows = (
    <Rows>
      {items.map((item, index) => {
        const { course, audiobook, title, coverUrl } = item;
        const shared = { title, text: words(item), last: index === items.length - 1 };
        return audiobook ? (
          <BookRow key={course} {...shared} mark={audiobook} onPress={() => router.push({ pathname: "/audiobook/[slug]", params: { slug: audiobook.slug } })} />
        ) : (
          <CourseRow key={course} {...shared} coverUrl={coverUrl} slug={course} onPress={() => router.push({ pathname: show ? "/course/[slug]/listen" : "/course/[slug]", params: { slug: course } })} />
        );
      })}
    </Rows>
  );
  return title ? <Section title={title}>{rows}</Section> : rows;
}
