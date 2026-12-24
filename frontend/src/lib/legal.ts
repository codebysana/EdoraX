// The legal pages (/legal/terms, /legal/privacy, /legal/refunds).
//
// The text must come from the owner, so nothing is written here for them. A page exists, and is
// linked in the footer, under the sign-up button and beside a course price, as soon as it has
// sections. Until then its address is a 404 and no link points to it.

export type LegalSection = { title: string; paragraphs: string[] };
export type LegalPage = { slug: "terms" | "privacy" | "refunds"; name: string; title: string; updated: string; sections: LegalSection[] };

export const LEGAL_PAGES: readonly LegalPage[] = [
  { slug: "terms", name: "Terms", title: "Terms of use", updated: "", sections: [] },
  { slug: "privacy", name: "Privacy", title: "Privacy policy", updated: "", sections: [] },
  { slug: "refunds", name: "Refunds", title: "Refund policy", updated: "", sections: [] },
];

export function legalPath(slug: LegalPage["slug"]): string {
  return `/legal/${slug}`;
}

export function publishedLegalPages(pages: readonly LegalPage[] = LEGAL_PAGES): LegalPage[] {
  return pages.filter((page) => page.sections.length > 0);
}
