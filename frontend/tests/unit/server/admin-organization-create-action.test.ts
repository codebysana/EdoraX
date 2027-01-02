import { beforeEach, describe, expect, it, vi } from "vitest";

const serverApiFetch = vi.fn();
const revalidatePath = vi.fn();
const redirect = vi.fn((url: string) => {
  throw new Error(`NEXT_REDIRECT ${url}`);
});

vi.mock("next/cache", () => ({ revalidatePath }));
vi.mock("next/navigation", () => ({ redirect }));
vi.mock("@/lib/api-server", () => ({ serverApiFetch }));

const { addOrganizationMemberAction, createOrganizationAction } = await import("@/server/actions/admin/organizations");

function form(values: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

describe("createOrganizationAction", () => {
  beforeEach(() => {
    serverApiFetch.mockReset();
    redirect.mockClear();
    serverApiFetch.mockResolvedValue({ organization: { id: "org-1" }, credential: { accessKey: "org_live_x", secret: "s" } });
  });

  it("sends the chosen organization type and the first admin's email", async () => {
    await expect(
      createOrganizationAction({ ok: false, message: "" }, form({ name: "Demo Academy", slug: "", type: "EDUCATION", adminEmail: "owner@school.test" }))
    ).rejects.toThrow("NEXT_REDIRECT");
    expect(serverApiFetch).toHaveBeenCalledWith("/api/v1/admin/organizations", {
      method: "POST",
      json: { name: "Demo Academy", slug: undefined, type: "EDUCATION", adminEmail: "owner@school.test" },
    });
  });

  it("leaves the type out when the form has none, so the API default applies", async () => {
    await expect(
      createOrganizationAction({ ok: false, message: "" }, form({ name: "Acme", adminEmail: "owner@acme.test" }))
    ).rejects.toThrow("NEXT_REDIRECT");
    expect(serverApiFetch.mock.calls[0][1].json.type).toBeUndefined();
  });
});

describe("addOrganizationMemberAction", () => {
  beforeEach(() => {
    serverApiFetch.mockReset();
    revalidatePath.mockClear();
    serverApiFetch.mockResolvedValue({ organizationId: "org-1", userId: "u-1", email: "user@school.test", role: "MENTOR" });
  });

  it("posts email and explicitly chosen role to the members endpoint", async () => {
    for (const role of ["MENTOR", "LEARNER", "ADMIN"] as const) {
      serverApiFetch.mockReset();
      serverApiFetch.mockResolvedValue({ organizationId: "org-1", userId: "u-1", email: "user@school.test", role });
      const res = await addOrganizationMemberAction(
        { ok: false, message: "" },
        form({ organizationId: "org-1", email: "user@school.test", role }),
      );
      expect(res.ok).toBe(true);
      expect(serverApiFetch).toHaveBeenCalledWith("/api/v1/admin/organizations/org-1/members", {
        method: "POST",
        json: { email: "user@school.test", role },
      });
    }
  });

  it("rejects missing or invalid role without calling the API", async () => {
    const missing = await addOrganizationMemberAction(
      { ok: false, message: "" },
      form({ organizationId: "org-1", email: "user@school.test" }),
    );
    expect(missing.ok).toBe(false);
    const invalid = await addOrganizationMemberAction(
      { ok: false, message: "" },
      form({ organizationId: "org-1", email: "user@school.test", role: "OWNER" }),
    );
    expect(invalid.ok).toBe(false);
    expect(serverApiFetch).not.toHaveBeenCalled();
  });
});
