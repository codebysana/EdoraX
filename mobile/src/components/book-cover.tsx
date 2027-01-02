import { memo, useMemo } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { SvgXml } from "react-native-svg";
import type { AudiobookMark } from "@/lib/audiobooks";
import { coverForPhone } from "@/lib/book-cover";
import type { Book } from "@/lib/player-store";
import { Cover } from "./cover";
import { color } from "./theme";

/** An audiobook's cover, two wide and three high. Decorative: the title is always written next to it. */
export const BookCover = memo(function BookCover({ title, slug, author, label, style }: AudiobookMark & { title: string; style?: StyleProp<ViewStyle> }) {
  const xml = useMemo(() => coverForPhone({ slug, title, author, label }), [slug, title, author, label]);
  return (
    <View aria-hidden style={[styles.book, style]}>
      <SvgXml xml={xml} width="100%" height="100%" />
    </View>
  );
});

/** The picture of what plays, for a place as high as `height`: a book stands in it, a course's picture fills it. */
export function PlayingCover({ book, height }: { book: Pick<Book, "course" | "title" | "coverUrl" | "audiobook">; height: number }) {
  return book.audiobook ? <BookCover {...book.audiobook} title={book.title} style={{ width: (height * 2) / 3 }} /> : <Cover url={book.coverUrl ?? null} slug={book.course} ratio={1} style={{ width: height, borderRadius: 3 }} />;
}

const styles = StyleSheet.create({
  // The spine is on the left, so only the right corners are round. Pale covers need the edge.
  book: { aspectRatio: 2 / 3, overflow: "hidden", borderTopRightRadius: 5, borderBottomRightRadius: 5, borderWidth: StyleSheet.hairlineWidth, borderColor: color.wire },
});
