import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { LiveDot } from "@/components/dot";
import { ListGhost } from "@/components/ghosts";
import { Fill } from "@/components/motion";
import { PageTabs } from "@/components/page-tabs";
import { Screen } from "@/components/screen";
import { color, font, gutter, touch } from "@/components/theme";
import { Button, Empty, Link, Notice, ProgressBar, Rows, Section, Stale, T } from "@/components/ui";
import type { BoardCategory, BoardEntry, Gamification, League } from "@/lib/api-types";
import { chase, place, tierName } from "@/lib/progress";
import { api } from "@/state/session";
import { useLoad } from "@/state/use-load";

const BOARDS: readonly { id: BoardCategory; label: string }[] = [
  { id: "weekly_xp", label: "This week" },
  { id: "all_time_xp", label: "All time" },
  { id: "streak", label: "Streaks" },
];

export default function RanksScreen() {
  const [category, setCategory] = useState<BoardCategory>("weekly_xp");
  const { data, error, busy, reload } = useLoad(async () => {
    const [you, board] = await Promise.all([api.gamification(), api.leaderboard(category)]);
    return { you, board };
  }, `ranks.${category}`);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function change(next: Parameters<typeof api.setGamification>[0]) {
    setSaving(true);
    setProblem(null);
    try {
      await api.setGamification(next);
      await reload();
    } catch (reason) {
      setProblem(reason instanceof Error ? reason.message : "That did not save. Try again.");
    } finally {
      setSaving(false);
    }
  }

  if (data?.you.hidden) {
    return (
      <Screen inTabs>
        <T tone="display">Ranks</T>
        {problem ? <Notice tone="error">{problem}</Notice> : null}
        <Empty title="Ranks are hidden" text="You chose to hide levels and leaderboards." mood="sleep" action={<Button label="Show them" busy={saving} onPress={() => void change({ hidden: false })} />} />
      </Screen>
    );
  }

  const board = data?.board;
  const next = board?.status === "ready" ? chase(board.entries, board.metricLabel) : null;
  return (
    <Screen inTabs onRefresh={reload}>
      <T tone="display">Ranks</T>
      {data ? <Stale error={error} onRetry={reload} /> : null}
      {problem ? <Notice tone="error">{problem}</Notice> : null}

      <PageTabs label="Leaderboard" tabs={BOARDS} now={category} onPick={setCategory} />

      {!data ? (
        error ? (
          <Empty title="Could not load the ranks" text={error} mood="sleep" action={<Button label="Try again" onPress={reload} busy={busy} />} />
        ) : (
          <ListGhost label="Loading the ranks" count={6} />
        )
      ) : board?.status === "ready" ? (
        <>
          {board.league ? <LeagueCard league={board.league} score={board.you.score} /> : null}
          {next ? (
            <View style={styles.chase}>
              <LiveDot size={44} mood="wave" />
              <T tone="label" style={styles.grow}>
                {next}
              </T>
            </View>
          ) : null}
          <Board entries={board.entries} unit={board.metricLabel} zone={board.league && category === "weekly_xp" ? board.league.promotionZone : 0} up={board.league?.nextTier ?? null} />
          {board.league ? null : (
            <T tone="small">
              You are {place(board.you.rank)} of {board.groupSize}.
            </T>
          )}
        </>
      ) : board?.status === "opt_in_required" ? (
        <Empty
          title="Join the leaderboard"
          text="Others see your first name, your last initial and your score. You can leave any time."
          mood="wave"
          action={<Button label="Join" busy={saving} onPress={() => void change({ leaderboardOptIn: true })} />}
        />
      ) : (
        <Empty title="No leaderboard for you yet" text={board?.status === "unavailable" && board.reason === "organization_disabled" ? "Your organisation has switched it off." : "Start a course to get a place on it."} mood="sleep" />
      )}

      {data ? <Growth you={data.you} /> : null}
      {board?.status === "ready" ? (
        <View style={styles.leave}>
          <Link quiet label="Leave the leaderboard" disabled={saving} onPress={() => void change({ leaderboardOptIn: false })} />
        </View>
      ) : null}
    </Screen>
  );
}

/** The learner's league this week: the one dark panel on the page. */
function LeagueCard({ league, score }: { league: League; score: number }) {
  const next = league.nextTier ? tierName(league.nextTier) : null;
  return (
    <View style={styles.league}>
      <View style={styles.leagueTop}>
        <View style={styles.grow}>
          <T tone="display" beside={170} style={styles.white}>
            {tierName(league.tier)} league
          </T>
          <T style={styles.soft}>{league.groupSize} people this week</T>
        </View>
        <T maxFontSizeMultiplier={1.2} style={styles.bigPlace} aria-label={`You are ${place(league.rank)}`}>
          {place(league.rank)}
        </T>
      </View>
      {next ? (
        <>
          <View role="progressbar" aria-label={`${score} of ${league.goal} XP`} aria-valuemin={0} aria-valuemax={league.goal} aria-valuenow={Math.min(score, league.goal)}>
            <Fill percent={league.goal > 0 ? (score / league.goal) * 100 : 100} ground={color.track} fill={color.marker} height={8} />
          </View>
          <T tone="small" style={styles.soft}>
            {league.goalMet ? `You reached ${league.goal} XP, so you move up to ${next} on Monday.` : `Earn ${league.goal} XP or finish in the top ${league.promotionZone} to move up to ${next}. You have ${score}.`}
          </T>
        </>
      ) : (
        <T tone="small" style={styles.soft}>
          This is the top league.
        </T>
      )}
    </View>
  );
}

function Board({ entries, unit, zone, up }: { entries: readonly BoardEntry[]; unit: string; zone: number; up: string | null }) {
  return (
    <Rows>
      {entries.map((entry, index) => {
        const lastUp = up !== null && entry.rank <= zone && (entries[index + 1]?.rank ?? 0) > zone;
        return (
          <View key={`${entry.rank}-${entry.name}-${index}`}>
            <View style={[styles.entry, index > 0 && styles.divided, entry.isYou && styles.you]}>
              <T tone="label" style={styles.rank}>
                {entry.rank}
              </T>
              <View aria-hidden style={[styles.initial, entry.rank <= 3 && { backgroundColor: color.marker }]}>
                <T tone="label">{entry.name.charAt(0).toUpperCase()}</T>
              </View>
              <T tone="label" style={[styles.grow, entry.isYou && { fontFamily: font.bold }]} numberOfLines={1}>
                {entry.isYou ? "You" : entry.name}
              </T>
              <T tone="label" style={{ color: color.muted }}>
                {entry.score.toLocaleString()} {unit}
              </T>
            </View>
            {lastUp ? (
              <T tone="small" style={styles.zone}>
                Everyone above this line moves up to {tierName(up)}
              </T>
            ) : null}
          </View>
        );
      })}
    </Rows>
  );
}

/** Level and career stay for good, unlike the weekly board. */
function Growth({ you }: { you: Gamification }) {
  const { level, career, xp } = you;
  if (!level && !career) return null;
  const need = career?.requiredForNext;
  return (
    <Section title="Yours to keep">
      {level ? (
        <View style={styles.growth}>
          <View style={styles.between}>
            <T tone="title">Level {level.level}</T>
            {xp ? <T tone="small">{xp.total.toLocaleString()} XP</T> : null}
          </View>
          <ProgressBar percent={level.percent} label={`Level ${level.level}, ${Math.round(level.percent)}% of the way to the next`} />
          <T tone="small">
            {level.toNext} XP to level {level.level + 1}
          </T>
        </View>
      ) : null}
      {career ? (
        <View style={styles.growth}>
          <View style={styles.between}>
            <T tone="title">{career.title}</T>
            <T tone="small">
              Career step {career.tierIndex} of {career.totalTiers}
            </T>
          </View>
          <View role="img" aria-label={`Step ${career.tierIndex} of ${career.totalTiers}`} style={styles.steps}>
            {Array.from({ length: career.totalTiers }, (_, index) => (
              <View key={index} style={[styles.step, index < career.tierIndex && { backgroundColor: color.cobalt }]} />
            ))}
          </View>
          <T tone="small">
            {career.nextTitle && need
              ? `${career.nextTitle} is next: finish ${need.courses} ${need.courses === 1 ? "course" : "courses"} in total, with an average of ${need.minScore}% or more.`
              : "You reached the top of the ladder."}
          </T>
        </View>
      ) : null}
    </Section>
  );
}

const styles = StyleSheet.create({
  grow: { flex: 1 },
  league: { marginHorizontal: -gutter, marginTop: -28, padding: gutter, paddingVertical: 24, gap: 12, backgroundColor: color.ink },
  leagueTop: { flexDirection: "row", alignItems: "center", gap: 16 },
  white: { color: "#FFFFFF" },
  soft: { color: color.onInk },
  bigPlace: { fontFamily: font.heading, fontSize: 40, lineHeight: 50, color: color.marker },
  chase: { flexDirection: "row", alignItems: "center", gap: 14, marginVertical: -8 },
  entry: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 58, paddingHorizontal: gutter },
  divided: { borderTopWidth: 1, borderTopColor: color.line },
  you: { backgroundColor: color.cobaltSoft },
  rank: { minWidth: 28, textAlign: "right", fontVariant: ["tabular-nums"] },
  initial: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: color.line },
  zone: { paddingHorizontal: gutter, paddingVertical: 8, backgroundColor: color.paper, borderTopWidth: 1, borderTopColor: color.line },
  growth: { gap: 8 },
  leave: { minHeight: touch, justifyContent: "center", alignItems: "center" },
  between: { flexDirection: "row", flexWrap: "wrap", columnGap: 12, alignItems: "baseline", justifyContent: "space-between" },
  steps: { flexDirection: "row", gap: 4 },
  step: { flex: 1, height: 8, backgroundColor: color.line },
});
