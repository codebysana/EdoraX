import { beforeEach, describe, expect, it, vi } from "vitest";

const serverApiFetch = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api-server", () => ({ serverApiFetch }));

import { loadMyCertificates } from "@/lib/my-certificates";

type Course = { slug: string; percentComplete: number; enrollmentStatus: string };
const finished = (slug: string): Course => ({ slug, percentComplete: 100, enrollmentStatus: "COMPLETED" });
const certificate = (courseSlug: string) => ({ courseSlug, code: `ED-${courseSlug.toUpperCase()}`, title: courseSlug });

/**
 * A small API: asking for a course's certificate creates it when the learner has earned it, as the real one does.
 * The list is fixed at the first request, because Next.js answers a repeated GET in one render from memory.
 */
function fakeApi({ courses = [], archivedCourses, issued = [], earned = [] }: { courses?: Course[]; archivedCourses?: Course[]; issued?: string[]; earned?: string[] }) {
  const have = [...issued];
  const list = { certificates: issued.map(certificate) };
  serverApiFetch.mockImplementation(async (path: string) => {
    if (path === "/api/v1/certificates/mine") return list;
    if (path === "/api/v1/learner/dashboard") return { courses, archivedCourses };
    const slug = path.match(/^\/api\/v1\/courses\/([\w-]+)\/certificate$/)?.[1];
    if (!slug) throw new Error(`unexpected request: ${path}`);
    if (slug === "broken") throw new Error("API error");
    if (earned.includes(slug) && !have.includes(slug)) have.push(slug);
    return { certificate: have.includes(slug) ? certificate(slug) : null };
  });
}
const slugs = async () => (await loadMyCertificates()).map((item) => item.courseSlug);
const asked = () => serverApiFetch.mock.calls.map(([path]) => path as string).filter((path) => path.startsWith("/api/v1/courses/"));

describe("loadMyCertificates", () => {
  beforeEach(() => {
    serverApiFetch.mockReset();
  });

  it("shows the certificate of a course finished before certificates were switched on", async () => {
    fakeApi({ courses: [finished("communication")], earned: ["communication"] });
    expect(await slugs()).toEqual(["communication"]);
  });

  it("covers archived courses and finished courses that gained lessons later", async () => {
    fakeApi({
      courses: [{ slug: "ownership", percentComplete: 90, enrollmentStatus: "COMPLETED" }],
      archivedCourses: [finished("logic-building")],
      earned: ["ownership", "logic-building"],
    });
    expect((await slugs()).sort()).toEqual(["logic-building", "ownership"]);
  });

  it("asks only for finished courses that have no certificate yet", async () => {
    fakeApi({ courses: [finished("communication"), finished("ownership"), { slug: "system-design", percentComplete: 40, enrollmentStatus: "IN_PROGRESS" }], issued: ["communication"] });
    await loadMyCertificates();
    expect(asked()).toEqual(["/api/v1/courses/ownership/certificate"]);
  });

  it("leaves out a finished course whose capstone check is still missing", async () => {
    fakeApi({ courses: [finished("software-engineering-concepts")] });
    expect(await slugs()).toEqual([]);
  });

  it("still shows the others when one course or the course list fails", async () => {
    fakeApi({ courses: [finished("broken"), finished("ownership")], issued: ["communication"], earned: ["ownership"] });
    // The certificate made just now is the newest, so it comes first.
    expect(await slugs()).toEqual(["ownership", "communication"]);

    serverApiFetch.mockImplementation(async (path: string) => {
      if (path === "/api/v1/certificates/mine") return { certificates: [certificate("communication")] };
      throw new Error("API error");
    });
    expect(await slugs()).toEqual(["communication"]);
  });
});
