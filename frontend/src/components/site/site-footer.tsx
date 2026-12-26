import Link from "next/link";
import { Wordmark } from "@/components/brand/wordmark";
import { FEATURE_PAGES, featurePath } from "@/components/marketing/edorax/feature-pages";
import { GUIDES, guidePath } from "@/components/marketing/edorax/guides";
import { CONTACT_EMAIL } from "@/lib/geo";
import { legalPath, publishedLegalPages } from "@/lib/legal";
import s from "./site-footer.module.css";

// The one footer of every public page, in groups so a visitor can scan it.

export function SiteFooter() {
  const groups: { title: string; links: { href: string; label: string }[] }[] = [
    {
      title: "Learn",
      links: [
        { href: "/catalog", label: "Courses" },
        { href: "/catalog?price=free", label: "Free courses" },
        { href: "/labs", label: "Labs" },
        { href: "/voice", label: "Voice tutors" },
        { href: "/learn", label: "All areas" },
      ],
    },
    {
      title: "Choose",
      links: [
        { href: "/#pricing", label: "Pricing" },
        { href: "/#tracks", label: "Career paths" },
        { href: "/#certificates", label: "Certificates" },
        { href: "/guides", label: "Guides" },
        ...GUIDES.map((guide) => ({ href: guidePath(guide.slug), label: `${guide.name} guide` })),
      ],
    },
    { title: "Features", links: FEATURE_PAGES.map((page) => ({ href: featurePath(page.slug), label: page.name })) },
    {
      title: "Edorax",
      links: [
        { href: "/about", label: "About" },
        { href: "/#faq", label: "Questions" },
        ...publishedLegalPages().map((page) => ({ href: legalPath(page.slug), label: page.name })),
        { href: `mailto:${CONTACT_EMAIL}`, label: CONTACT_EMAIL },
      ],
    },
  ];

  return (
    <footer className={s.footer}>
      <div className={s.wrap}>
        <Link href="/" aria-label="Edorax home" className={s.logo}>
          <Wordmark tone="dark" height={26} />
        </Link>
        <nav aria-label="Footer" className={s.groups}>
          {groups.map((group) => (
            <div key={group.title}>
              <h2 className={s.title}>{group.title}</h2>
              <ul className={s.list}>
                {group.links.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href}>{link.label}</Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>
    </footer>
  );
}
