// The legal pages (/legal/terms, /legal/privacy, /legal/refunds): their names and which ones are out.
//
// The words come from the owner and live in lib/legal-text.ts. A page is `ready` once the owner has
// approved its whole text. Then it opens, and it is linked in the footer, under the sign-up button and
// beside a course price. Until then its address is a 404 and no link points to it.

export type LegalSlug = "terms" | "privacy" | "refunds";
export type LegalPage = { slug: LegalSlug; name: string; title: string; ready: boolean };

export const LEGAL_PAGES: readonly LegalPage[] = [
  // Waits for the name, address and country of the business.
  { slug: "terms", name: "Terms", title: "Terms of use", ready: false },
  { slug: "privacy", name: "Privacy", title: "Privacy policy", ready: true },
  { slug: "refunds", name: "Refunds", title: "Refund policy", ready: true },
];

export function legalPath(slug: LegalSlug): string {
  return `/legal/${slug}`;
}

export function publishedLegalPages(pages: readonly LegalPage[] = LEGAL_PAGES): LegalPage[] {
  return pages.filter((page) => page.ready);
}
