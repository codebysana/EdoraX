import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { VisualLabRunner } from "@/components/labs/VisualLabRunner";
import { SITE_SHARE_IMAGE } from "@/lib/site";
import { fitDescription } from "@/lib/seo";
import { isLabSlug } from "@/shared/lab/slugs";
import { visualLabSummary } from "@/lib/visual-labs";
import { loadVisualLabDetail } from "@/lib/visual-labs-server";
import { LabPageFrame } from "./lab-page-frame";

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const lab = isLabSlug(slug) ? visualLabSummary(slug) : null;
  if (!lab) return { title: "Lab not found" };
  return {
    title: lab.title,
    description: fitDescription(lab.purpose, [
      slug.startsWith("hld-") ? "A system design lab on Edorax that runs in your browser." : "An interactive lab on Edorax that runs in your browser.",
      "Change it, break it and watch what happens.",
    ]),
    alternates: { canonical: `/labs/visual/${slug}` },
    openGraph: { title: `${lab.title} | Edorax labs`, url: `/labs/visual/${slug}`, images: [SITE_SHARE_IMAGE] },
  };
}

/** One visual lab on its own page, the same board a course chapter embeds. */
export default async function VisualLabPage({ params }: { params: Params }) {
  const { slug } = await params;
  if (!isLabSlug(slug)) notFound();
  const lab = visualLabSummary(slug);
  if (!lab) notFound();
  const { access, progress } = await loadVisualLabDetail(slug);
  return (
    <LabPageFrame>
      {/* data-nosnippet: the board's labels and readouts; the meta description says what the lab is. */}
      <div data-nosnippet="">
        <VisualLabRunner slug={slug} access={access} initialProgress={progress} />
      </div>
    </LabPageFrame>
  );
}
