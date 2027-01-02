import { Pressable, StyleSheet, View } from "react-native";
import { feel } from "@/state/feel";
import { color, font, gutter, touch } from "./theme";
import { T } from "./ui";

/** Names at the top of a page to switch between its parts. They share one line, so they only grow as far as they fit. */
export function PageTabs<Id extends string>({ label, tabs, now, onPick }: { label: string; tabs: readonly { id: Id; label: string }[]; now: Id; onPick: (id: Id) => void }) {
  return (
    <View role="tablist" aria-label={label} style={styles.tabs}>
      {tabs.map(({ id, label }) => (
        <Pressable key={id} role="tab" aria-selected={id === now} onPress={() => (feel.tick(), onPick(id))} style={[styles.tab, id === now && styles.tabOn]}>
          <T tone="label" maxFontSizeMultiplier={1.4} style={id === now ? styles.tabOnText : { color: color.muted }}>
            {label}
          </T>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  tabs: { flexDirection: "row", flexWrap: "wrap", marginHorizontal: -gutter, paddingHorizontal: gutter - 12, borderBottomWidth: 1, borderBottomColor: color.line, marginTop: -12 },
  tab: { minHeight: touch, paddingHorizontal: 12, justifyContent: "center", borderBottomWidth: 3, borderBottomColor: "transparent", marginBottom: -1 },
  tabOn: { borderBottomColor: color.cobalt },
  tabOnText: { color: color.ink, fontFamily: font.bold },
});
