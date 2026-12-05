import { planRedirect, redirectPath, type RedirectRow } from "../redirects"

const row = (id: string, source_path: string, target_path: string, enabled = true): RedirectRow =>
  ({ id, source_path, target_path, enabled })

describe("redirectPath", () => {
  it("accepts internal storefront paths and normalises case", () => {
    expect(redirectPath.parse("/Products/Rose-Bouquet")).toBe("/products/rose-bouquet")
  })

  it.each([
    "https://evil.example/x", "//evil.example", "/products/../account", "/products/", "products/x",
    "/products/x?next=//evil", "/javascript:alert(1)",
  ])("rejects %s", (path) => {
    expect(redirectPath.safeParse(path).success).toBe(false)
  })
})

describe("planRedirect", () => {
  it("rejects a redirect to the same path", () => {
    expect(planRedirect([], "/products/a", "/products/a")).toEqual({ ok: false, reason: "SAME_PATH" })
  })

  it("follows a target that is already redirected", () => {
    expect(planRedirect([row("r1", "/products/b", "/products/c")], "/products/a", "/products/b"))
      .toMatchObject({ ok: true, target: "/products/c" })
  })

  it("re-points older redirects so every path resolves in one hop", () => {
    const plan = planRedirect([row("r1", "/products/a", "/products/b")], "/products/b", "/products/c")
    expect(plan).toEqual({ ok: true, target: "/products/c", retarget: [{ id: "r1", target_path: "/products/c" }], disable: [] })
  })

  it("disables an older redirect that would now point to itself after a rename back", () => {
    const plan = planRedirect([row("r1", "/products/a", "/products/b")], "/products/b", "/products/a")
    expect(plan).toEqual({ ok: true, target: "/products/a", retarget: [], disable: ["r1"] })
  })

  it("supersedes a reverse redirect instead of creating a loop", () => {
    expect(planRedirect([row("r1", "/products/b", "/products/a")], "/products/a", "/products/b"))
      .toEqual({ ok: true, target: "/products/b", retarget: [], disable: ["r1"] })
  })

  it("collapses a longer chain without looping back", () => {
    const rows = [row("r1", "/products/c", "/products/a"), row("r2", "/products/b", "/products/c")]
    expect(planRedirect(rows, "/products/a", "/products/b"))
      .toEqual({ ok: true, target: "/products/c", retarget: [], disable: ["r1"] })
  })

  it("ignores disabled redirects", () => {
    expect(planRedirect([row("r1", "/products/b", "/products/c", false)], "/products/a", "/products/b"))
      .toMatchObject({ ok: true, target: "/products/b" })
  })
})
