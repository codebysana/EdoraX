import Link from "next/link";

/** The entry point to /settings/data, shown under Security in every profile settings screen. */
export function DataCenterLink() {
  return (
    <div className="rounded-2xl border bg-card p-6">
      <h2 className="text-lg font-semibold tracking-tight">Your data</h2>
      <p className="mt-1 text-sm leading-6 text-muted-foreground">
        Download your information or ask us to delete your account.
      </p>
      <Link href="/settings/data" className="mt-3 inline-block text-sm font-medium underline underline-offset-4">
        Open Personal Data Center
      </Link>
    </div>
  );
}
