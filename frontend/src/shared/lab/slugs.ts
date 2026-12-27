// GENERATED from server/src/shared — do not edit here. Run `pnpm sync-shared` in server/.
// Labs a chapter may embed as <Lab slug="..." />.
// See agent-ip/work/system-design/04-component-lab-platform.md. The frontend
// registry (frontend/src/lab/registry.ts) maps each slug to a LabSpec and a
// frontend test keeps the two lists identical. A breaking change to a lab gets
// a new slug, so chapters that already use the old one keep working.
export const LAB_SLUGS = [
  "hld-m2-utilisation-knee",
  "hld-m4-three-tiers",
  "hld-m20-wasla-redirects",
  "hld-visual-url-shortener",
  "hld-visual-news-feed",
  "hld-visual-chat",
  "hld-visual-product-search",
  "hld-visual-ride-matching",
  "hld-visual-ticket-drop",
  "hld-visual-web-crawler",
  "hld-visual-video-platform",
  "aws-web-tier",
  "k8s-web-app",
  "docker-compose-stack",
  "linux-single-host",
  "net-explore-office",
  "net-lab-fix-office",
  "net-lab-plan-school",
  "net-lab-build-two-subnets",
  "net-lab-home-router",
  "net-lab-no-internet",
] as const;

export type LabSlug = (typeof LAB_SLUGS)[number];

const labSlugSet: ReadonlySet<string> = new Set(LAB_SLUGS);

export function isLabSlug(value: unknown): value is LabSlug {
  return typeof value === "string" && labSlugSet.has(value);
}

/**
 * How many checks each lab scores: a challenge lab's checks, the four target
 * checks for a plain HLD lab, a net lab's checks / plan needs / build goals.
 * The server validates saved progress against this so a client cannot claim
 * a pass with a made-up total (the old 1/1 trick). A frontend test keeps
 * these counts identical to the lab registry specs — update both together
 * when a lab's checks change. 0 means the lab scores nothing (explore).
 */
export const LAB_CHECK_COUNTS: Record<LabSlug, number> = {
  "hld-m2-utilisation-knee": 4,
  "hld-m4-three-tiers": 4,
  "hld-m20-wasla-redirects": 4,
  "hld-visual-url-shortener": 11,
  "hld-visual-news-feed": 11,
  "hld-visual-chat": 11,
  "hld-visual-product-search": 12,
  "hld-visual-ride-matching": 11,
  "hld-visual-ticket-drop": 11,
  "hld-visual-web-crawler": 11,
  "hld-visual-video-platform": 9,
  "aws-web-tier": 4,
  "k8s-web-app": 4,
  "docker-compose-stack": 4,
  "linux-single-host": 4,
  "net-explore-office": 0,
  "net-lab-fix-office": 4,
  "net-lab-plan-school": 6,
  "net-lab-build-two-subnets": 5,
  "net-lab-home-router": 5,
  "net-lab-no-internet": 6,
};

export function labCheckCount(slug: LabSlug): number {
  return LAB_CHECK_COUNTS[slug];
}
