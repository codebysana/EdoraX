import type { AudiobookMark } from "@/lib/audiobooks";
import { BookCover } from "./book-cover";
import { Icon } from "./icon";
import { color } from "./theme";
import { Row } from "./ui";

const THUMB = 52;

/** An audiobook as a row: its cover, its title and a few words about it. */
export function BookRow({ mark, title, text, last, onPress }: { mark: AudiobookMark; title: string; text: string; last: boolean; onPress: () => void }) {
  return <Row front={<BookCover {...mark} title={title} style={{ width: THUMB }} />} frontWidth={THUMB} title={title} text={text} last={last} end={<Icon name="chevron-forward" size={18} color={color.muted} />} onPress={onPress} />;
}
