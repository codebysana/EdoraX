import type { Metadata } from "next";
import type { AdminDeletionRequestItem } from "@/shared/api/data-center";
import { serverApiFetch } from "@/lib/api-server";
import { AdminPageHeader } from "@/components/admin/admin-ui";
import { DeletionQueue } from "@/components/data-center/deletion-queue";

export const metadata: Metadata = { title: "Account deletions" };

export default async function AdminAccountDeletionsPage() {
  const requests = await serverApiFetch<AdminDeletionRequestItem[]>("/api/v1/data-center/admin/deletions");
  return (
    <div className="space-y-6 sm:space-y-8">
      <AdminPageHeader
        eyebrow="Operations"
        title="Account deletions"
        description="Completing a request erases personal data and cannot be undone. Payments and enrollments are kept without identifying details."
      />
      <DeletionQueue initial={requests} />
    </div>
  );
}
