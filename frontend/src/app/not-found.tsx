import type { Metadata } from "next";
import Link from "next/link";
import { Dot } from "@/components/brand/dot";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import { homeRouteForRole } from "@/server/auth/access-rules";
import { getSessionUser } from "@/server/auth/guards";

export const metadata: Metadata = { title: "Page not found" };

/** A wrong or old address: say so, and give a search and the two main ways on. */
export default async function NotFound() {
  // A 404 must still draw when the API does not answer.
  const user = await getSessionUser().catch(() => null);
  return (
    <div className="flex min-h-full flex-1 flex-col bg-background">
      <SiteHeader account={user ? { href: homeRouteForRole(user.role), label: "Dashboard" } : null} returnHere={false} />
      <main id="main-content" tabIndex={-1} className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center px-4 py-14 text-center outline-none sm:py-20">
        <Dot mood="think" size={120} />
        <h1 className="mt-6 text-[32px] leading-tight tracking-[-0.035em] sm:text-[40px]">We can&apos;t find this page</h1>
        <p className="mt-3 text-lg text-muted-foreground">The address may be old or have a typing mistake. Search for a course, or pick a place to start.</p>
        <form action="/catalog" method="get" role="search" aria-label="Find courses" className="mt-8 flex w-full max-w-md gap-2">
          <input
            type="search"
            name="q"
            maxLength={120}
            aria-label="Search courses or topics"
            placeholder="Try AI, AWS or Docker"
            className="h-12 min-w-0 flex-1 rounded-md border border-input bg-card px-3 text-base outline-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus"
          />
          <button type="submit" className={buttonVariants({ size: "lg", className: "h-12" })}>
            Search
          </button>
        </form>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link href="/catalog" className={cn(buttonVariants({ size: "lg", variant: "outline" }))}>
            All courses
          </Link>
          <Link href="/labs" className={cn(buttonVariants({ size: "lg", variant: "outline" }))}>
            Labs
          </Link>
          <Link href="/" className={cn(buttonVariants({ size: "lg", variant: "outline" }))}>
            Home page
          </Link>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
