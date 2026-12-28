export type SettingsGroupId = "details" | "experience" | "assessment" | "pricing" | "people";

export interface SettingsGroupMeta {
  id: SettingsGroupId;
  label: string;
  summary: string;
}

export interface SettingsIndexEntry {
  id: string;
  label: string;
  description: string;
  group: SettingsGroupId;
  /** DOM element id to scroll into view after switching groups. */
  anchorId: string;
  keywords: string[];
}

export const SETTINGS_GROUPS: readonly SettingsGroupMeta[] = [
  {
    id: "details",
    label: "Course details",
    summary: "Title, summary, cover, ZIP updates, archive and delete",
  },
  {
    id: "experience",
    label: "Learner experience",
    summary: "Goal, catalog tags, chapter order, variants, certificate",
  },
  {
    id: "assessment",
    label: "Assessment & integrity",
    summary: "Quiz integrity, exam mode, camera photos, AI grading",
  },
  {
    id: "pricing",
    label: "Pricing",
    summary: "Free or paid enrollment, price, discount coupons",
  },
  {
    id: "people",
    label: "People & access",
    summary: "Course team, co-instructors, ownership transfer",
  },
] as const;

export const SETTINGS_INDEX: readonly SettingsIndexEntry[] = [
  {
    id: "title-summary",
    label: "Title & description",
    description: "Course name and catalog summary shown to learners.",
    group: "details",
    anchorId: "course-details",
    keywords: ["name", "title", "description", "summary", "catalog"],
  },
  {
    id: "cover-image",
    label: "Cover image",
    description: "Upload a cover image or set a cover URL.",
    group: "details",
    anchorId: "course-details",
    keywords: ["cover", "thumbnail", "image", "banner", "photo"],
  },
  {
    id: "zip-update",
    label: "Update course from ZIP",
    description: "Upload a course package to update modules and lessons.",
    group: "details",
    anchorId: "course-zip-update",
    keywords: ["zip", "upload", "import", "package", "sync"],
  },
  {
    id: "archive-delete",
    label: "Archive or delete course",
    description: "Unpublish to draft, archive enrollments, or permanently delete.",
    group: "details",
    anchorId: "course-lifecycle",
    keywords: ["archive", "unpublish", "delete", "remove", "draft", "danger"],
  },
  {
    id: "goal-difficulty",
    label: "Goal, difficulty & hours",
    description: "Project goal, level, estimated hours, and catalog category.",
    group: "experience",
    anchorId: "learning-rules",
    keywords: ["goal", "difficulty", "hours", "category", "subcategory", "tags"],
  },
  {
    id: "progression-order",
    label: "Chapter order & module independence",
    description: "Control sequential locking and standalone modules.",
    group: "experience",
    anchorId: "learning-rules",
    keywords: ["order", "sequential", "lock", "unlock", "module", "progress", "variant"],
  },
  {
    id: "certificate-design",
    label: "Certificate design",
    description: "Choose the certificate template learners earn on completion.",
    group: "experience",
    anchorId: "certificate-heading",
    keywords: ["certificate", "completion", "diploma", "template", "badge"],
  },
  {
    id: "quiz-integrity",
    label: "Quiz integrity & camera photos",
    description: "Exam mode (browser or desktop lockdown) and optional camera photos.",
    group: "assessment",
    anchorId: "quiz-integrity",
    keywords: ["integrity", "quiz", "camera", "exam", "proctor", "lockdown", "cheat", "photos", "snapshots"],
  },
  {
    id: "ai-grading",
    label: "AI grading",
    description: "Auto-grade open questions or review AI grading drafts.",
    group: "assessment",
    anchorId: "ai-grading-section",
    keywords: ["ai", "grading", "auto-grade", "open questions", "review", "draft"],
  },
  {
    id: "enrollment-pricing",
    label: "Enrollment type & price",
    description: "Set free or paid enrollment, price, and currency.",
    group: "pricing",
    anchorId: "pricing",
    keywords: ["price", "pricing", "paid", "free", "currency", "checkout", "billing"],
  },
  {
    id: "discount-coupons",
    label: "Discount coupons",
    description: "Create and manage promo codes for paid enrollments.",
    group: "pricing",
    anchorId: "course-coupons-section",
    keywords: ["coupon", "coupons", "discount", "promo", "code", "voucher"],
  },
  {
    id: "course-team",
    label: "Course team",
    description: "Invite co-instructors and mentors who can teach and grade.",
    group: "people",
    anchorId: "course-team",
    keywords: ["team", "mentor", "instructor", "co-instructor", "collaborator", "access", "members"],
  },
  {
    id: "transfer-ownership",
    label: "Hand over course (transfer)",
    description: "Move the course into an organization or transfer to another mentor.",
    group: "people",
    anchorId: "course-transfer-section",
    keywords: ["transfer", "hand over", "owner", "ownership", "organization", "move"],
  },
] as const;

/** Maps current group ids AND all legacy hash anchors so deep links never break. */
const HASH_TO_GROUP: Record<string, SettingsGroupId> = {
  details: "details",
  "course-details": "details",
  "course-zip-update": "details",
  "course-lifecycle": "details",
  experience: "experience",
  learning: "experience",
  "learning-rules": "experience",
  certificate: "experience",
  assessment: "assessment",
  ai: "assessment",
  "ai-grading": "assessment",
  integrity: "assessment",
  "quiz-integrity": "assessment",
  pricing: "pricing",
  "course-coupons": "pricing",
  people: "people",
  team: "people",
  "course-team": "people",
  transfer: "people",
};

export function resolveSettingsGroup(rawHash?: string | null): SettingsGroupId {
  if (!rawHash) return "details";
  const cleaned = rawHash.replace(/^#/, "").trim().toLowerCase();
  return HASH_TO_GROUP[cleaned] ?? "details";
}

export function searchSettingsIndex(query: string): SettingsIndexEntry[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return [];
  const terms = normalized.split(/\s+/).filter(Boolean);
  return SETTINGS_INDEX.filter((entry) => {
    const haystack = `${entry.label} ${entry.description} ${entry.keywords.join(" ")}`.toLowerCase();
    return terms.every((term) => haystack.includes(term));
  });
}

export function groupLabelFor(id: SettingsGroupId): string {
  return SETTINGS_GROUPS.find((g) => g.id === id)?.label ?? "Course details";
}
