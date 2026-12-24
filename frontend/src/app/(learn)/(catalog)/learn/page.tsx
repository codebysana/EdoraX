import type { Metadata } from "next";
import { SITE_SHARE_IMAGE } from "@/lib/site";
import { loadAudiobookLibrary } from "@/lib/audiobook-library";
import { LEARN_AREAS, audiobooksStatus } from "@/lib/learn-areas";
import { AREA_ICON } from "@/components/areas/area-icon";
import { AreaHero, AreaPage, AreaSection, CardGrid, InfoCard } from "@/components/areas/area-page";

export const metadata: Metadata = {
  title: "Everything you can learn",
  description: "Courses, audiobooks, labs, bite-sized practice, daily puzzles and on-call tutors. One place to learn tech and human skills.",
  alternates: { canonical: "/learn" },
  openGraph: { title: "Everything you can learn on Edorax", url: "/learn", images: [SITE_SHARE_IMAGE] },
};

export default async function LearnHubPage() {
  const { books } = await loadAudiobookLibrary();
  const areas = LEARN_AREAS.map((area) => (area.id === "audiobooks" ? { ...area, status: audiobooksStatus(books.length) } : area));
  return (
    <AreaPage>
      <AreaHero
        eyebrow="Edorax"
        title="Six ways to learn, one place"
        mood="wave"
        intro="Read a course, listen to it on the go, build in a lab, practise for a few minutes, solve today's puzzle, or talk a topic through. Pick what suits your day."
      />

      <AreaSection id="areas" title="The areas" intro="Each area says if it is open now or still on the way.">
        <CardGrid>
          {areas.map((area) => {
            const Icon = AREA_ICON[area.id];
            return (
              <InfoCard
                key={area.id}
                title={area.name}
                body={area.summary}
                href={area.href}
                status={area.status}
                icon={<Icon className="size-6" />}
                cta={area.status === "coming-soon" ? "See what is coming" : area.id === "audiobooks" ? "Open the shelf" : `Open ${area.short.toLowerCase()}`}
                meta={area.tagline}
              />
            );
          })}
        </CardGrid>
      </AreaSection>
    </AreaPage>
  );
}
