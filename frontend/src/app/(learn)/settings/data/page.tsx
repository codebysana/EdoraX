import type { Metadata } from "next";
import type { DataCenterOverview } from "@/shared/api/data-center";
import { requireVerifiedUser } from "@/server/auth/guards";
import { serverApiFetch } from "@/lib/api-server";
import { DataCenter } from "@/components/data-center/data-center";

export const metadata: Metadata = { title: "Personal Data Center" };

export default async function DataCenterPage() {
  await requireVerifiedUser();
  const overview = await serverApiFetch<DataCenterOverview>("/api/v1/data-center");

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="text-2xl font-semibold tracking-tight">Personal Data Center</h1>
      <p className="mt-1 text-sm leading-6 text-muted-foreground">
        Download a copy of your data, or ask us to delete your account.
      </p>
      <DataCenter initial={overview} />
    </div>
  );
}
