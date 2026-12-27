// GENERATED from server/src/shared — do not edit here. Run `pnpm sync-shared` in server/.
// Wire contract for the Personal Data Center (/api/v1/data-center): data exports and account
// deletion requests.

export const DATA_EXPORT_CATEGORIES = [
  "profile",
  "learning",
  "certificates",
  "notes",
  "support",
  "ai",
  "payments",
  "activity",
] as const;
export type DataExportCategory = (typeof DATA_EXPORT_CATEGORIES)[number];

export const DATA_EXPORT_CATEGORY_INFO: Record<DataExportCategory, { label: string; description: string }> = {
  profile: { label: "Profile and account", description: "Name, email, settings, skills and preferences." },
  learning: { label: "Learning history", description: "Enrollments, chapter progress, your answers, mentor feedback and study time." },
  certificates: { label: "Certificates", description: "Certificates issued to you, with their verification links." },
  notes: { label: "Notes and highlights", description: "Your highlights, heading notes and course ratings." },
  support: { label: "Questions and messages", description: "Your help threads and the messages in them." },
  ai: { label: "AI interviews and voice sessions", description: "Transcripts and feedback from your sessions." },
  payments: { label: "Payments", description: "What you were charged for courses." },
  activity: { label: "Activity and rewards", description: "XP, credits, app activity, kudos and notifications." },
};

export type DataExportStatus = "QUEUED" | "PROCESSING" | "READY" | "FAILED" | "EXPIRED";
export type AccountDeletionStatus = "PENDING" | "CANCELLED" | "COMPLETED" | "REJECTED";

export type DataExportItem = {
  id: string;
  categories: DataExportCategory[];
  status: DataExportStatus;
  sizeBytes: number | null;
  createdAt: string;
  completedAt: string | null;
  expiresAt: string | null;
  /** Set only while the file can be downloaded. Needs the owner's session. */
  downloadPath: string | null;
};

export type AccountDeletionItem = {
  id: string;
  status: AccountDeletionStatus;
  reason: string | null;
  requestedAt: string;
  scheduledFor: string;
  resolvedAt: string | null;
  history: { status: AccountDeletionStatus; note: string | null; at: string }[];
};

export type DataCenterOverview = {
  exports: DataExportItem[];
  deletion: AccountDeletionItem | null;
  /** Deletion asks for the password when the account has one, otherwise for the email address. */
  hasPassword: boolean;
  email: string;
  exportLinkDays: number;
  deletionGraceDays: number;
};

export type AdminDeletionRequestItem = AccountDeletionItem & { userId: string; email: string };
