import type { Metadata } from "next";
import { Fragment } from "react";
import { notFound } from "next/navigation";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { CONTACT_EMAIL } from "@/lib/geo";
import { legalPath, publishedLegalPages } from "@/lib/legal";
import { LEGAL_TEXT } from "@/lib/legal-text";
import { homeRouteForRole } from "@/server/auth/access-rules";
import { getSessionUser } from "@/server/auth/guards";

// Terms, privacy and refunds, drawn from lib/legal-text.ts. A page that is not ready is a 404.
export const dynamicParams = false;

export function generateStaticParams() {
  return publishedLegalPages().map((page) => ({ slug: page.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const page = publishedLegalPages().find((item) => item.slug === slug);
  return page ? { title: page.title, description: `The ${page.title.toLowerCase()} of Edorax, in plain words.`, alternates: { canonical: legalPath(page.slug) } } : {};
}

/** "support@edorax.com" in a sentence becomes a link; everything else is plain text. */
function Words({ children }: { children: string }) {
  const [before, ...rest] = children.split(CONTACT_EMAIL);
  return (
    <>
      {before}
      {rest.map((part, index) => (
        <Fragment key={index}>
          <a href={`mailto:${CONTACT_EMAIL}`} className="font-bold text-primary underline underline-offset-4">
            {CONTACT_EMAIL}
          </a>
          {part}
        </Fragment>
      ))}
    </>
  );
}

export default async function LegalPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const page = publishedLegalPages().find((item) => item.slug === slug);
  const text = page ? LEGAL_TEXT[page.slug] : undefined;
  if (!page || !text) notFound();
  const user = await getSessionUser();
  const lines = (items: string[] | undefined) =>
    items?.map((paragraph) => (
      <p key={paragraph} className="mt-3 text-lg leading-8">
        <Words>{paragraph}</Words>
      </p>
    ));
  return (
    <div className="flex min-h-full flex-1 flex-col bg-background">
      <SiteHeader account={user ? { href: homeRouteForRole(user.role), label: "Dashboard" } : null} />
      <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 outline-none sm:px-6">
        <h1 className="text-[32px] leading-tight tracking-[-0.035em] sm:text-[40px]">{page.title}</h1>
        <p className="mt-2 text-base text-muted-foreground">Last updated: {text.updated}</p>
        {text.sections.map((section) => (
          <section key={section.title} className="mt-8">
            <h2 className="text-2xl tracking-[-0.02em]">{section.title}</h2>
            {lines(section.paragraphs)}
            {section.table ? (
              <table className="mt-4 w-full border-collapse border border-border bg-card text-left text-base">
                <thead>
                  <tr className="bg-muted">
                    {section.table.head.map((cell) => (
                      <th key={cell} scope="col" className="w-1/2 border border-border px-3 py-2.5 font-bold sm:px-4">
                        {cell}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {section.table.rows.map(([first, second]) => (
                    <tr key={first}>
                      <th scope="row" className="border border-border px-3 py-2.5 align-top font-medium sm:px-4">
                        {first}
                      </th>
                      <td className="border border-border px-3 py-2.5 align-top sm:px-4">{second}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : null}
            {lines(section.after)}
          </section>
        ))}
      </main>
      <SiteFooter />
    </div>
  );
}
