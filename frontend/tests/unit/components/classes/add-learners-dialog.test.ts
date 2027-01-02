import { describe, expect, it } from "vitest";
import { countUniqueLearners, describeAddResult, emailsIn } from "@/components/classes/add-learners-dialog";

describe("emailsIn", () => {
  it("finds every distinct email in pasted text, lower-cased", () => {
    expect(emailsIn("Ada <ADA@school.edu>, ben@school.edu\nben@school.edu; not-an-email")).toEqual(["ada@school.edu", "ben@school.edu"]);
  });

  it("returns nothing for text without emails", () => {
    expect(emailsIn("Ada, Ben")).toEqual([]);
  });
});

describe("countUniqueLearners", () => {
  const ada = { userId: "u1", name: "Ada", email: "Ada@School.edu" };
  const ben = { userId: "u2", name: "Ben", email: null };

  it("deduplicates a learner who is both picked and pasted by email", () => {
    expect(countUniqueLearners([ada, ben], ["ada@school.edu", "cara@school.edu"])).toBe(3);
  });

  it("counts picked learners and pasted emails when there is no overlap", () => {
    expect(countUniqueLearners([ben], ["cara@school.edu"])).toBe(2);
    expect(countUniqueLearners([], [])).toBe(0);
  });
});

describe("describeAddResult", () => {
  const ada = { userId: "u1", name: "Ada", email: "ada@school.edu" };
  const ben = { userId: "u2", name: "Ben", email: null };

  it("says who was added, who was already there and who could not be found", () => {
    expect(describeAddResult({ added: [ada], alreadyInClass: [ben], noSeat: [], notFound: ["x@y.com"], skippedIds: [] })).toEqual([
      "Added 1 learner: Ada.",
      "Already in this class: Ben.",
      "Not one of the organisation's learners: x@y.com. Invite them to the organisation first, or share the join link.",
    ]);
  });

  it("reports learners left out for lack of a seat", () => {
    expect(describeAddResult({ added: [], alreadyInClass: [], noSeat: [ada], notFound: [], skippedIds: [] })).toEqual([
      "Not added, no organisation seat left: Ada.",
    ]);
  });

  it("says so when nothing happened", () => {
    expect(describeAddResult({ added: [], alreadyInClass: [], noSeat: [], notFound: [], skippedIds: [] })).toEqual(["No one was added."]);
  });
});
