import { Suspense } from "react";
import { HeroLab } from "./hero-lab/hero-lab";
import { HeroFloaters } from "./hero-floaters";
import { HomeAi } from "./home-ai";
import { HomeFeatureTabs, HomeVisualLabs } from "./home-showcase";
import { ExploreFeatures } from "./feature-page";
import { StartFreeMenu } from "./start-free-menu";
import { CatalogSections, CatalogSectionsFallback, Certificates, Faq, FinalCall, Pricing, ResearchReferences } from "./home-sections";
import { visualLabGroups } from "@/lib/visual-labs";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import type { ShellLabTotals } from "@/lib/shell-labs-server";
import s from "./edorax-landing.module.css";

// The Edorax home page. Static markup with inline brand values so it matches the
// approved design one to one; only the hero's lab window is interactive. The sections
// under it, some of them fed by the live catalog, live in home-sections.tsx. Font variables (--font-unbounded, --font-dm-sans) are defined
// globally in layout.tsx.

export function EdoraxLanding({ dashboardHref = null, shellLabs = null }: { dashboardHref?: string | null; shellLabs?: ShellLabTotals | null }) {
  const labGroups = visualLabGroups();
  return (
    <div className={s.root} style={{ width: "100%", boxSizing: "border-box", background: "#F6F7FB", color: "#0A0F2C", fontFamily: "var(--font-dm-sans), system-ui, sans-serif", fontSize: "18px", lineHeight: "1.55" }}>
      <SiteHeader tone="light" account={dashboardHref ? { href: dashboardHref, label: "Dashboard" } : null} />
      <main id="main-content" tabIndex={-1} style={{ outline: "none" }}>
        <section id="top" style={{ width: "100%", background: "#F6F7FB", color: "#0A0F2C", position: "relative" }}>
          <HeroFloaters />
          <div className={s.hero} style={{ maxWidth: "1200px", margin: "0 auto", padding: "60px 24px 88px", boxSizing: "border-box", textAlign: "center" }}>
            <h1 className={s.h1} style={{ margin: "0", fontFamily: "var(--font-unbounded), sans-serif", fontWeight: "700", fontSize: "68px", lineHeight: "1.04", letterSpacing: "-0.04em" }}>
              Run it. Break it. <span style={{ boxShadow: "inset 0 -0.3em 0 #FFC933" }}>Learn it.</span>
            </h1>
            <p className={s.heroLead} style={{ margin: "22px auto 0", fontSize: "20px", color: "#46507A", maxWidth: "700px", textWrap: "balance" }}>Real shell labs, a system design board you can break, and lessons you can read or hear. Try one right here before you pay a thing.</p>
            <div className={s.heroCtas} style={{ marginTop: "32px", display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "14px" }}>
              <StartFreeMenu />
              <a href="#tracks" style={{ color: "#0A0F2C", textDecoration: "none", fontWeight: "700", padding: "13px 28px", border: "2px solid #0A0F2C" }}>Find your path</a>
            </div>
            <ul className={s.ticks} aria-label="What you get" style={{ listStyle: "none", margin: "24px 0 0", padding: "0", display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "8px 24px", fontSize: "15px", color: "#46507A" }}>
              {["No account to try", "Free starter courses", "10 USD per course, no subscription"].map((t) => (
                <li key={t} style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
                  <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                    <circle cx="8" cy="8" r="8" fill="#2434E0" />
                    <path d="M4.5 8.3 L7 10.6 L11.5 5.6" stroke="#FFFFFF" strokeWidth="1.8" fill="none" />
                  </svg>
                  {t}
                </li>
              ))}
            </ul>
            <div className={s.labWrap} style={{ marginTop: "120px" }}>
              <HeroLab />
            </div>
          </div>
        </section>
      <Suspense fallback={<CatalogSectionsFallback />}>
        <CatalogSections shellLabs={shellLabs} />
      </Suspense>
      <HomeVisualLabs labCount={labGroups.reduce((sum, group) => sum + group.labs.length, 0)} areas={labGroups.map((group) => group.title)} />
      {/* Dark and light bands alternate: visual labs (dark), the tabs (white), AI (dark), then light again. */}
      <HomeFeatureTabs shellLabs={shellLabs} />
      <HomeAi />
      <ExploreFeatures />
      <Certificates />
      <Pricing shellLabs={shellLabs} />
      <ResearchReferences />
      <Faq />
      <FinalCall />
      </main>
      <SiteFooter />
    </div>
  );
}
