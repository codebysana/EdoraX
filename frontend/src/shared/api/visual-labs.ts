// GENERATED from server/src/shared — do not edit here. Run `pnpm sync-shared` in server/.
// Wire contract for saved visual lab progress and design snapshots.

/**
 * Who is looking at a lab, as far as saving progress goes. A visitor, a
 * signed-in learner whose email is not verified yet, and an unreachable API
 * are three different states with three different next steps.
 */
export type VisualLabAccess = "signed-in" | "guest" | "unverified" | "unavailable";

export const VISUAL_LAB_SNAPSHOT_MAX_BYTES = 64 * 1024;
export const VISUAL_LAB_MAX_CHECKS = 200;

export interface VisualLabProgressSummary {
  labSlug: string;
  passed: boolean;
  checksPassed: number;
  checksTotal: number;
  passedAt: string | null;
  updatedAt: string;
}

export interface VisualLabProgressDetail extends VisualLabProgressSummary {
  designSnapshot: unknown | null;
}

export interface SaveVisualLabProgressBody {
  passed: boolean;
  checksPassed: number;
  checksTotal: number;
  designSnapshot?: unknown | null;
}

/**
 * Why a save awarded the XP it did, so the UI never promises XP silently
 * withheld: XP is enrollment-gated platform-wide, and a learner who passes
 * before enrolling can still earn it by passing again after enrolling.
 */
export type VisualLabXpReason =
  | "awarded"
  | "already_awarded"
  | "not_enrolled"
  | "xp_disabled"
  | "not_passed";

export interface SaveVisualLabProgressResponse {
  progress: VisualLabProgressDetail;
  xpAwarded: number;
  xpReason: VisualLabXpReason;
}
