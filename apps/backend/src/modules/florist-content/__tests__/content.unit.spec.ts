import { contentDocument } from "../schema"

const document = {
  title: "Florist appointments", description: "", kind: "service", indexable: false,
  blocks: [{ type: "text", title: "Enquiries", body: "Ask the store about a service." }],
}

describe("editorial validation", () => {
  it("accepts typed text and rejects unsafe paths and executable block types", () => {
    expect(contentDocument.safeParse(document).success).toBe(true)
    for (const path of ["//foreign.example", "javascript:alert(1)", "/%2f%2fforeign.example"]) {
      expect(contentDocument.safeParse({ ...document, blocks: [
        { type: "links", title: "Test", links: [{ label: "Test", path }] },
      ] }).success).toBe(false)
    }
    expect(contentDocument.safeParse({ ...document, blocks: [
      { type: "html", body: "<script>alert(1)</script>" },
    ] }).success).toBe(false)
    expect(contentDocument.safeParse({ ...document, kind: "paid_booking" }).success).toBe(false)
  })
})
