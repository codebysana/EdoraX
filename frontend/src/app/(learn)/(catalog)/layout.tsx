import { canAccessLearnSurface, getSessionUser } from "@/server/auth/guards";
import { getActiveSurface } from "@/server/auth/surface";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";

// The catalog is public: anyone can browse courses, and only enrolling needs an account.
// Signed-in learners inherit the persistent workspace shell from the shared (learn) layout.
export default async function CatalogLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  const learner =
    user && (user.role === "ADMIN" || user.emailVerified) && canAccessLearnSurface(user) && (await getActiveSurface(user.role)) === "learn";

  if (user && learner) return children;

  return (
    <div className="flex min-h-full flex-1 flex-col bg-background">
      <SiteHeader account={user ? { href: "/my-courses", label: "My learning" } : null} />
      <main id="main-content" tabIndex={-1} className="w-full flex-1 outline-none">
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
