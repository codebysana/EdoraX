import { beforeEach, describe, expect, it, vi } from "vitest";

const serverApiFetch = vi.fn();
const revalidatePath = vi.fn();
const redirect = vi.fn((url: string) => {
  throw new Error(`NEXT_REDIRECT ${url}`);
});

vi.mock("next/cache", () => ({ revalidatePath }));
vi.mock("next/navigation", () => ({ redirect }));
vi.mock("@/lib/api-server", () => ({ serverApiFetch }));

const { createOrganizationAction } = await import("@/server/actions/admin/organizations");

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
