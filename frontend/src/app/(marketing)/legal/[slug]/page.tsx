import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { legalPath, publishedLegalPages } from "@/lib/legal";

// Terms, privacy and refunds, drawn from lib/legal.ts. A page without text yet is a 404.
export const dynamicParams = false;

export function generateStaticParams() {
  return publishedLegalPages().map((page) => ({ slug: page.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const page = publishedLegalPages().find((item) => item.slug === slug);
  return page ? { title: page.title, alternates: { canonical: legalPath(page.slug) } } : {};
}

export default async function LegalPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const page = publishedLegalPages().find((item) => item.slug === slug);
  if (!page) notFound();
  return (
    <div className="flex min-h-full flex-1 flex-col bg-background">
      <SiteHeader />
      <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 outline-none sm:px-6">
        <h1 className="text-[32px] leading-tight tracking-[-0.035em] sm:text-[40px]">{page.title}</h1>
        <p className="mt-2 text-base text-muted-foreground">Last updated: {page.updated}</p>
        {page.sections.map((section) => (
          <section key={section.title} className="mt-8">
            <h2 className="text-2xl tracking-[-0.02em]">{section.title}</h2>
            {section.paragraphs.map((paragraph) => (
              <p key={paragraph} className="mt-3 text-lg leading-8">
                {paragraph}
              </p>
            ))}
          </section>
        ))}
      </main>
      <SiteFooter />
    </div>
  );
}
