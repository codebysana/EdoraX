import "server-only";
import { serverApiFetch } from "@/lib/api-server";
import { downloadsFromReleases, type DesktopDownload, type DesktopRelease } from "@/lib/desktop-release";
import { shellTopicLabel, type PublicShellLab } from "@/lib/shell-labs";
import type { BrowserLab } from "@/lib/browser-lab/types";

/** The public shell lab catalogue. An API that is down gives an empty list, so the page still opens. */
export async function loadShellLabs(): Promise<PublicShellLab[]> {
  try {
    return (await serverApiFetch<{ labs: PublicShellLab[] }>("/api/v1/shell-labs/public", { token: null })).labs;
  } catch {
    return [];
  }
}

/** One lab by slug, or null when it does not exist (or the API cannot be reached). */
export async function loadShellLab(slug: string): Promise<PublicShellLab | null> {
  return (await loadShellLabs()).find((lab) => lab.slug === slug) ?? null;
}

/**
 * A lab the learner runs in their own GitHub Codespace: the lab as the page shows it (no checks or
 * solutions), the template repository they start from, and the steps they have passed. Null when
 * the visitor is not signed in or the lab does not run in a Codespace.
 */
export async function loadCodespaceShellLab(slug: string): Promise<{ lab: BrowserLab; template: { repo: string; url: string }; done: string[] } | null> {
  try {
    const [{ lab, template }, { progress }] = await Promise.all([
      serverApiFetch<{ lab: BrowserLab; template: { repo: string; url: string } }>(`/api/v1/shell-labs/codespaces/labs/${encodeURIComponent(slug)}`),
      serverApiFetch<{ progress: Record<string, string[]> }>("/api/v1/shell-labs/progress"),
    ]);
    return { lab, template, done: progress[slug] ?? [] };
  } catch {
    return null;
  }
}

/**
 * The whole lab and the steps this learner has passed, for the browser runtime. Null when the
 * visitor is not signed in, has no verified email, or the lab does not run in the browser.
 */
export async function loadBrowserShellLab(slug: string): Promise<{ lab: BrowserLab; done: string[] } | null> {
  try {
    const [{ lab }, { progress }] = await Promise.all([
      serverApiFetch<{ lab: BrowserLab }>(`/api/v1/shell-labs/browser/${encodeURIComponent(slug)}`),
      serverApiFetch<{ progress: Record<string, string[]> }>("/api/v1/shell-labs/progress"),
    ]);
    return { lab, done: progress[slug] ?? [] };
  } catch {
    return null;
  }
}

/**
 * A lab that runs on the lab machines, as the lab page shows it (no check scripts or solutions: the
 * server runs the checks), and the steps this learner has passed. Null when the visitor is not
 * signed in, has no verified email, or the lab does not run there.
 */
export async function loadHostedShellLab(slug: string): Promise<{ lab: BrowserLab; done: string[] } | null> {
  try {
    const [{ lab }, { progress }] = await Promise.all([
      serverApiFetch<{ lab: BrowserLab }>(`/api/v1/shell-labs/hosted/labs/${encodeURIComponent(slug)}`),
      serverApiFetch<{ progress: Record<string, string[]> }>("/api/v1/shell-labs/progress"),
    ]);
    return { lab, done: progress[slug] ?? [] };
  } catch {
    return null;
  }
}

/** The steps the signed-in learner has passed, per lab. Empty for a visitor or when the API cannot be reached. */
export async function loadShellLabProgress(): Promise<Record<string, string[]>> {
  try {
    return (await serverApiFetch<{ progress: Record<string, string[]> }>("/api/v1/shell-labs/progress")).progress;
  } catch {
    return {};
  }
}

const RELEASES_API = "https://api.github.com/repos/devweekends/Edorax/releases?per_page=10";

/** The installer file for each system, from the newest desktop release on GitHub (asked once an hour). */
export async function loadDesktopDownloads(): Promise<DesktopDownload[]> {
  try {
    const response = await fetch(RELEASES_API, { next: { revalidate: 3600 }, headers: { Accept: "application/vnd.github+json" }, signal: AbortSignal.timeout(4_000) });
    const releases = response.ok ? ((await response.json()) as DesktopRelease[]) : [];
    return downloadsFromReleases(Array.isArray(releases) ? releases : []);
  } catch {
    return downloadsFromReleases([]);
  }
}

export type ShellLabTotals = { total: number; browser: number; topics: { id: string; label: string; count: number }[] };

const TOTALS_TTL_MS = 300_000;
let totalsCache: { value: ShellLabTotals; expiresAt: number } | null = null;

/**
 * How many shell labs there are, for every page that says a number. It comes from the same list the
 * Labs page shows, so the numbers cannot disagree. Null when the API cannot be reached: then a page
 * leaves the number out.
 */
export async function getShellLabTotals(): Promise<ShellLabTotals | null> {
  if (totalsCache && Date.now() < totalsCache.expiresAt) return totalsCache.value;
  // A page that only wants a number does not wait long for it.
  const labs = await Promise.race([loadShellLabs(), new Promise<PublicShellLab[]>((resolve) => setTimeout(resolve, 2_000, []))]);
  if (labs.length === 0) return totalsCache?.value ?? null;
  const counts = new Map<string, number>();
  for (const lab of labs) counts.set(lab.topic, (counts.get(lab.topic) ?? 0) + 1);
  const value = {
    total: labs.length,
    browser: labs.filter((lab) => lab.browser).length,
    topics: [...counts].map(([id, count]) => ({ id, label: shellTopicLabel(id as PublicShellLab["topic"]), count })).sort((a, b) => b.count - a.count),
  };
  totalsCache = { value, expiresAt: Date.now() + TOTALS_TTL_MS };
  return value;
}
