import { Children, type ReactNode } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, useWindowDimensions, View, type PressableProps, type StyleProp, type TextProps, type ViewStyle } from "react-native";
import { largestScale } from "@/lib/large-text";
import { LiveDot } from "./dot";
import { Icon, type IconName } from "./icon";
import { Fill, Press } from "./motion";
import { color, font, gutter, pageWidth, radius, touch } from "./theme";

type Tone = "display" | "heading" | "section" | "title" | "body" | "label" | "small";

type Words = TextProps & { tone?: Tone; /** The width that something next to these words takes, its gap included. Their longest word then stays in one piece. */ beside?: number };

/** The size of a page's second heading, for a page that has to know whether one fits. */
export const headingSize = 21;

export function T({ tone = "body", ...props }: Words) {
  const heading = tone === "display" || tone === "heading" || tone === "section";
  if (heading || props.beside !== undefined || props.maxFontSizeMultiplier) return <Held {...props} tone={tone} font={heading ? "heading" : "body"} />;
  return <Text {...props} style={[styles[tone], props.style]} />;
}

/** Words that grow with the phone's text size up to a point. Without a limit of their own, that is when the longest word fills the line. */
function Held({ tone, font, beside = 0, style, ...props }: Words & { tone: Tone; font: "heading" | "body" }) {
  const { width, fontScale } = useWindowDimensions();
  const look = [styles[tone], style];
  const words = Children.toArray(props.children)
    .filter((part) => typeof part === "string" || typeof part === "number")
    .join("");
  const room = Math.min(width - 2 * gutter, pageWidth) - beside;
  const most = props.maxFontSizeMultiplier ?? largestScale(words, StyleSheet.flatten(look)?.fontSize ?? 16, room, font);
  return (
    <Text
      {...props}
      maxFontSizeMultiplier={most}
      role={props.role ?? (tone === "display" || tone === "heading" ? "heading" : undefined)}
      // Android holds back the letters but not the space between the lines, so that is left to the font.
      style={most && fontScale > most ? [look, styles.ownLines] : look}
    />
  );
}

export function Button({
  label,
  kind = "primary",
  busy,
  disabled,
  icon,
  front,
  lines,
  style,
  ...props
}: Omit<PressableProps, "children" | "style"> & { label: string; kind?: "primary" | "quiet" | "danger"; busy?: boolean; icon?: IconName; /** A mark of its own, where an icon would be. */ front?: ReactNode; lines?: number; style?: StyleProp<ViewStyle> }) {
  return (
    <Press {...props} role="button" aria-busy={busy} disabled={disabled || busy} outer={style} style={[styles.button, buttonLook[kind], disabled && !busy && styles.disabled]}>
      {busy ? <ActivityIndicator color={buttonText[kind].color} /> : null}
      {icon ? <Icon name={icon} size={20} color={buttonText[kind].color} /> : null}
      {busy ? null : front}
      <Text numberOfLines={lines} style={[styles.buttonText, lines === 1 && styles.oneLine, buttonText[kind]]}>
        {label}
      </Text>
    </Press>
  );
}

export function ProgressBar({ percent, label }: { percent: number; label: string }) {
  const value = Math.max(0, Math.min(100, Math.round(percent)));
  return (
    <View role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={value}>
      <Fill percent={value} ground={color.cobaltSoft} fill={color.cobalt} />
    </View>
  );
}

export function Notice({ children, tone = "plain" }: { children: ReactNode; tone?: "plain" | "error" }) {
  return (
    <View role={tone === "error" ? "alert" : undefined} style={[styles.notice, tone === "error" && styles.noticeError]}>
      <T tone="label" style={tone === "error" ? { color: color.danger } : undefined}>
        {children}
      </T>
    </View>
  );
}

/** A page that shows what the phone last saw, because the newest answer did not come. */
export function Stale({ error, onRetry }: { error: string | null; onRetry: () => void }) {
  if (!error) return null;
  return (
    <View role="alert" style={styles.stale}>
      <Icon name="cloud-offline-outline" size={20} color={color.muted} />
      <T tone="small" style={styles.staleWords}>
        Could not refresh. This is what you last saw.
      </T>
      <Link label="Try again" onPress={onRetry} />
    </View>
  );
}

/** Words to tap, for what matters less than a button. */
export function Link({ label, quiet, ...props }: Omit<PressableProps, "children" | "style"> & { label: string; quiet?: boolean }) {
  return (
    <Pressable role="button" hitSlop={14} {...props} style={({ pressed }) => pressed && { opacity: 0.5 }}>
      <T tone="label" style={{ color: quiet ? color.muted : color.cobalt }}>
        {label}
      </T>
    </Pressable>
  );
}

/** A titled part of a page, with an optional link or a few words at the end of its title. */
export function Section({ title, note, link, onLink, children }: { title: string; note?: string; link?: string; onLink?: () => void; children: ReactNode }) {
  return (
    <View style={styles.sectionBox}>
      <View style={styles.sectionHead}>
        <T tone="section" role="heading" style={styles.shrink}>
          {title}
        </T>
        {note ? <T tone="small">{note}</T> : null}
        {link ? <Link role="link" label={link} onPress={onLink} /> : null}
      </View>
      {children}
    </View>
  );
}

/** Rows that belong together, with a hairline between them. */
export function Rows({ children }: { children: ReactNode }) {
  return <View style={styles.rows}>{children}</View>;
}

const ROW_GAP = 14;

/** One tappable row: something at the front, words, something at the end. With `frontWidth`, no word of its title breaks. */
export function Row({ front, frontWidth, title, text, end, last, ...props }: Omit<PressableProps, "children" | "style"> & { front?: ReactNode; frontWidth?: number; title: string; text?: ReactNode; end?: ReactNode; last?: boolean }) {
  return (
    <Pressable role="link" {...props} style={({ pressed }) => [styles.row, !last && styles.rowLine, pressed && { backgroundColor: color.cobaltSoft }]}>
      {front}
      <View style={styles.rowWords}>
        <T tone="label" beside={frontWidth === undefined ? undefined : frontWidth + ROW_GAP + (end ? 18 + ROW_GAP : 0)}>
          {title}
        </T>
        {typeof text === "string" ? <T tone="small">{text}</T> : text}
      </View>
      {end}
    </Pressable>
  );
}

/** A whole screen, or section, with nothing to list: loading, a problem, or simply empty. */
export function Empty({ title, text, action, busy, mood = "happy" }: { title: string; text?: string; action?: ReactNode; busy?: boolean; mood?: "happy" | "wave" | "sleep" }) {
  return (
    <View style={styles.empty}>
      {busy ? <ActivityIndicator size="large" color={color.cobalt} aria-label={title} /> : <LiveDot mood={mood} />}
      <T tone="title" style={styles.centered}>
        {title}
      </T>
      {text ? <T style={[styles.centered, { color: color.muted }]}>{text}</T> : null}
      {action}
    </View>
  );
}

const buttonLook = StyleSheet.create({
  primary: { backgroundColor: color.cobalt, borderColor: color.cobalt },
  quiet: { backgroundColor: color.card, borderColor: color.line },
  danger: { backgroundColor: color.card, borderColor: color.danger },
});
const buttonText = { primary: { color: "#FFFFFF" }, quiet: { color: color.cobalt }, danger: { color: color.danger } };

const styles = StyleSheet.create({
  ownLines: { lineHeight: undefined },
  display: { fontFamily: font.heading, fontSize: 27, lineHeight: 35, letterSpacing: -0.6, color: color.ink },
  heading: { fontFamily: font.heading, fontSize: headingSize, lineHeight: 29, letterSpacing: -0.4, color: color.ink },
  section: { fontFamily: font.heading, fontSize: 16, lineHeight: 23, letterSpacing: -0.2, color: color.ink },
  title: { fontFamily: font.bold, fontSize: 18, lineHeight: 25, color: color.ink },
  body: { fontFamily: font.body, fontSize: 16, lineHeight: 24, color: color.ink },
  label: { fontFamily: font.medium, fontSize: 15, lineHeight: 21, color: color.ink },
  small: { fontFamily: font.body, fontSize: 14, lineHeight: 20, color: color.muted },
  button: { minHeight: touch, borderRadius: radius, borderWidth: 1, paddingHorizontal: 18, paddingVertical: 11, flexDirection: "row", gap: 10, alignItems: "center", justifyContent: "center" },
  buttonText: { fontFamily: font.bold, fontSize: 16, lineHeight: 22, textAlign: "center", flexShrink: 1 },
  // The button centres it. Centred once more, Android cuts the start off words that are too long for the line.
  oneLine: { textAlign: "left" },
  disabled: { opacity: 0.5 },
  stale: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 4 },
  staleWords: { flex: 1 },
  notice: { borderRadius: radius, borderWidth: 1, borderColor: color.line, backgroundColor: color.card, padding: 14 },
  noticeError: { borderColor: color.danger, backgroundColor: color.dangerSoft },
  empty: { alignItems: "center", justifyContent: "center", gap: 12, padding: 28, flexGrow: 1 },
  centered: { textAlign: "center" },
  sectionBox: { gap: 14 },
  sectionHead: { flexDirection: "row", flexWrap: "wrap", alignItems: "baseline", justifyContent: "space-between", columnGap: 16, rowGap: 2 },
  shrink: { flexShrink: 1 },
  rows: { marginHorizontal: -gutter, backgroundColor: color.card, borderTopWidth: 1, borderBottomWidth: 1, borderColor: color.line },
  row: { flexDirection: "row", alignItems: "center", gap: ROW_GAP, minHeight: 64, paddingHorizontal: gutter, paddingVertical: 12 },
  rowLine: { borderBottomWidth: 1, borderBottomColor: color.line },
  rowWords: { flex: 1, gap: 2 },
});
