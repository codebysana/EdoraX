import { LEARN_AREAS, areaById } from "@/lib/learn-areas";

// What the "Learn" button of the phone bottom bar opens, and the tabs across the top of those pages.
// Only for signed-in learners: the public /learn hub, the sitemap and the desktop sidebar keep using
// LEARN_AREAS, where Courses is the public catalog.

export interface LearnTab {
  label: string;
  href: string;
}

/** The learner's own courses come first, because that is what most people open Learn for. */
export const PHONE_LEARN_HREF = "/my-courses";

const labs = areaById("labs");

export const LEARN_TABS: readonly LearnTab[] = [
  { label: "My learning", href: PHONE_LEARN_HREF },
  { label: "All courses", href: areaById("courses").href },
  { label: labs.short, href: labs.href },
  ...LEARN_AREAS.filter((area) => area.id !== "courses" && area.id !== "labs" && area.status !== "coming-soon").map((area) => ({
    label: area.short,
    href: area.href,
  })),
];

export function activeLearnTab(pathname: string): LearnTab | null {
  return LEARN_TABS.find((tab) => tab.href === pathname) ?? null;
}

/** Only on the main page of each area. A lab, a book or a course has its own way back and needs the room. */
export function showLearnTabs(pathname: string): boolean {
  return pathname === "/learn" || activeLearnTab(pathname) !== null;
}
