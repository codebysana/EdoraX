import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

/** The width and the back link of a visual lab page. The page and its placeholder share it, so nothing moves between them. */
export function LabPageFrame({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-7 sm:px-6 sm:py-10 lg:px-8">
      <Link
        href="/labs/visual"
        className="inline-flex min-h-11 items-center gap-2 text-base font-bold text-primary outline-none underline-offset-4 hover:underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-brand-yellow"
      >
        <ArrowLeft className="size-4" aria-hidden />
        All visual labs
      </Link>
      {children}
    </div>
  );
}
