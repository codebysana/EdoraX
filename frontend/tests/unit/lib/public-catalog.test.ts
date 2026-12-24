import { describe, expect, it } from "vitest";
import { CATALOG_TOPICS, filterCourses, parseCatalogFilters, sortCatalog, topicsForCourse } from "@/lib/catalog-filters";
import { aiKeyNote, courseAuthor, coursePrice, courseSlugFromPath, descriptionWithoutAuthor, enrollLabel, prerequisites } from "@/lib/course-facts";
import { KNOWN_RELEASE, downloadsFromReleases } from "@/lib/desktop-release";
import { LEGAL_PAGES, publishedLegalPages } from "@/lib/legal";
import { LEGAL_TEXT } from "@/lib/legal-text";
import { audiobooksStatus } from "@/lib/learn-areas";
import { authHref } from "@/components/site/site-header";

type Course = Parameters<typeof filterCourses>[0][number];
const course = (over: Partial<Course>): Course => ({
  title: "A course", description: null, projectGoal: null, subcategory: null, tags: [], category: "TECH", difficulty: "Medium",
  estimatedHours: 20, pricingType: "PAID", priceCents: 1000, instructorName: "Dev Weekends", ratingAverage: null, ratingCount: 0, ...over,
});

const docker = course({ title: "Docker in Practice", tags: ["docker", "containers"], category: "CLOUD_DEVOPS", description: "Free tools you run yourself." });
const html = course({ title: "HTML Foundations for Web Development", pricingType: "FREE", priceCents: 0, difficulty: "Beginner", estimatedHours: 8 });
const sql = course({ title: "Database Challenges", tags: ["database", "sql"], ratingCount: 3, ratingAverage: 4, difficulty: "Beginner" });
const pipelines = course({ title: "Pipelines", tags: ["databases"], difficulty: "Advanced", estimatedHours: 68 });
const all = [docker, html, sql, pipelines];
const find = (params: Record<string, string>) => filterCourses(all, parseCatalogFilters(params)).map((item) => item.title);

describe("catalog filters", () => {
  it("shows free courses only, from the filter and from the word free in the search", () => {
    expect(find({ price: "free" })).toEqual([html.title]);
    expect(find({ q: "free" })).toEqual([html.title]);
    expect(find({ price: "paid" })).not.toContain(html.title);
  });

  it("finds a topic whichever way the tag is written", () => {
    expect(find({ topic: "data" })).toEqual([sql.title, pipelines.title]);
  });

  it("needs every word, and gives nothing for a word no course has", () => {
    expect(find({ q: "docker containers" })).toEqual([docker.title]);
    expect(find({ q: "React" })).toEqual([]);
  });

  it("matches from the start of a word, and a short word only as a whole", () => {
    expect(find({ q: "AI" })).toEqual([]);
    expect(find({ q: "contain" })).toEqual([docker.title]);
    expect(find({ q: "!!" })).toEqual([]);
    expect(filterCourses([course({ title: "Learn AI", tags: ["ci-cd"] })], parseCatalogFilters({ q: "ai CI/CD" }))).toHaveLength(1);
  });

  it("keeps older links with tag and subcategory working, and ignores values it does not know", () => {
    expect(find({ tag: "docker" })).toEqual([docker.title]);
    expect(parseCatalogFilters({ price: "cheap", level: "NEW", topic: "x", sort: "y" })).toEqual({ query: "", price: null, level: null, topic: null, sort: "recommended" });
  });

  it("orders by reviews, by level and by length", () => {
    expect(sortCatalog(all, "recommended")[0]).toBe(sql);
    expect(sortCatalog(all, "level").map((c) => c.difficulty)).toEqual(["Beginner", "Beginner", "Medium", "Advanced"]);
    expect(sortCatalog(all, "short")[0]).toBe(html);
  });

  it("keeps the topic list short", () => {
    expect(CATALOG_TOPICS.length).toBeLessThanOrEqual(15);
    expect(topicsForCourse(html)).toContain("web");
  });
});

describe("course facts", () => {
  it("puts the price on the button", () => {
    expect(enrollLabel(docker)).toBe("Enroll for $10");
    expect(enrollLabel(html)).toBe("Start free");
    expect(coursePrice(course({ priceCents: 950 }))).toBe("$9.50");
  });

  it("reads what to know first from the description", () => {
    expect(prerequisites("Learn it. Before you start you should be able to use a terminal and Git; chapter 1 checks this. More.")).toBe("Be able to use a terminal and Git.");
    expect(prerequisites("You need no earlier course: only simple English.")).toBe("You need no earlier course: only simple English.");
    expect(prerequisites("A course.")).toBeNull();
  });

  it("says when a part needs the learner's own AI key", () => {
    expect(aiKeyNote("Practise with an AI interviewer on your own key, or with a written exercise that completes the same step.")).toMatch(/your own AI key.*written exercise/);
    expect(aiKeyNote("Practise with the AI interviewer on your own key, or with a written exercise.")).not.toBeNull();
    expect(aiKeyNote("Runs with no paid API key.")).toBeNull();
  });

  it("shows the person who wrote the course", () => {
    expect(courseAuthor({ description: "By Sam Lee. Learn it.", instructorName: "Dev Weekends" })).toBe("Sam Lee");
    expect(courseAuthor({ description: "By Sam Lee, for a cohort. Learn it.", instructorName: "Dev Weekends" })).toBe("Sam Lee");
    expect(courseAuthor({ description: "Learn it by doing.", instructorName: "Dev Weekends" })).toBe("Dev Weekends");
    expect(descriptionWithoutAuthor("By Sam Lee. Learn it.")).toBe("Learn it.");
    expect(courseAuthor({ description: "By the end of this course, you can cook.", instructorName: "Dev Weekends" })).toBe("Dev Weekends");
    expect(prerequisites("Before you start you should know Node.js and Git. More.")).toBe("Know Node.js and Git.");
  });

  it("knows the course a sign-up is for", () => {
    expect(courseSlugFromPath("/courses/aws-in-practice/checkout")).toBe("aws-in-practice");
    expect(courseSlugFromPath("/enroll/dw-level-1")).toBe("dw-level-1");
    expect(courseSlugFromPath("/labs/shell/linux-1")).toBeNull();
    expect(courseSlugFromPath("/catalog?q=x")).toBeNull();
  });
});

describe("public pages", () => {
  it("brings people back to the page they were on", () => {
    expect(authHref("login", "/labs/shell/linux-1")).toBe("/login?redirectTo=%2Flabs%2Fshell%2Flinux-1");
    expect(authHref("signup", "/catalog", "price=free")).toBe("/signup?redirectTo=%2Fcatalog%3Fprice%3Dfree");
    expect(authHref("login", "/")).toBe("/login");
  });

  it("gives each system its own installer, from the newest release that has one", () => {
    const newer = { tag_name: "desktop-v0.2.0", assets: [{ name: "Edorax.Setup.0.2.0.exe", browser_download_url: "https://example.test/new.exe" }] };
    const files = downloadsFromReleases([{ tag_name: "desktop-v0.3.0", draft: true, assets: KNOWN_RELEASE.assets }, newer]);
    expect(files.map((file) => file.id)).toEqual(["windows", "mac", "linux-deb", "linux-rpm"]);
    expect(files[0]).toMatchObject({ url: "https://example.test/new.exe", version: "0.2.0" });
    expect(files[1].url).toMatch(/darwin-arm64-0\.1\.3\.zip$/);
    expect(new Set(files.map((file) => file.url)).size).toBe(4);
  });

  it("opens a legal page only with its approved text, and never with an open blank", () => {
    const open = publishedLegalPages();
    expect(open.map((page) => page.slug)).toEqual(["privacy", "refunds"]);
    for (const page of LEGAL_PAGES) expect(Boolean(LEGAL_TEXT[page.slug]), page.slug).toBe(page.ready);
    // Every word a visitor reads, one by one: no brackets, no gaps, no stand-in text.
    const words = Object.values(LEGAL_TEXT).flatMap((text) => [
      text.updated,
      ...text.sections.flatMap((section) => [section.title, ...(section.paragraphs ?? []), ...(section.after ?? []), ...(section.table ? [...section.table.head, ...section.table.rows.flat()] : [])]),
    ]);
    expect(words.length).toBeGreaterThan(30);
    for (const word of words) {
      expect(word.trim(), word).not.toBe("");
      expect(word).not.toMatch(/[[\]{}<>_]|\.\.\.|…|[\u2013\u2014]/);
      expect(word).not.toMatch(/\b(tbd|tbc|todo|xxx+|placeholder|lorem|your company|company name|legal name)\b/i);
    }
  });

  it("promises the full price for 14 days", () => {
    const refunds = JSON.stringify(LEGAL_TEXT.refunds);
    expect(refunds).toContain("within 14 days of paying, for any reason");
    expect(refunds).toContain("We refund the full price");
  });

  it("calls audiobooks open only when there is a book", () => {
    expect(audiobooksStatus(0)).toBe("coming-soon");
    expect(audiobooksStatus(2)).toBe("live");
  });
});
