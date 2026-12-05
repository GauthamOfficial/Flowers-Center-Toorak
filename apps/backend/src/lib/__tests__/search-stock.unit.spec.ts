import { isInStock, stockChannel } from "../../search/helpers/stock"

const product = (variants: object[], channels = ["sc_web"]) => ({
  id: "prod_1",
  sales_channels: channels.map((id) => ({ id })),
  variants: variants as never,
})

describe("product stock for the in-stock filter", () => {
  it("prefers the florist checkout channel, otherwise the first channel", () => {
    expect(stockChannel(product([], ["sc_a", "sc_florist"]), "sc_florist")).toBe("sc_florist")
    expect(stockChannel(product([], ["sc_a", "sc_b"]), "sc_florist")).toBe("sc_a")
    expect(stockChannel(product([], []), "sc_florist")).toBeUndefined()
  })

  it("treats untracked and backorderable variants as always available", () => {
    expect(isInStock(product([{ id: "v1", manage_inventory: false }]), new Map())).toBe(true)
    expect(isInStock(product([{ id: "v1", manage_inventory: true, allow_backorder: true }]), new Map([["v1", 0]]))).toBe(true)
  })

  it("needs stock in at least one tracked variant", () => {
    const variants = [{ id: "v1", manage_inventory: true }, { id: "v2", manage_inventory: true }]
    expect(isInStock(product(variants), new Map([["v1", 0], ["v2", 3]]))).toBe(true)
    expect(isInStock(product(variants), new Map([["v1", 0], ["v2", 0]]))).toBe(false)
  })

  it("has no limit without an inventory item, but cannot confirm uncomputed variants", () => {
    expect(isInStock(product([{ id: "v1", manage_inventory: true }]), new Map([["v1", null]]))).toBe(true)
    expect(isInStock(product([{ id: "v1", manage_inventory: true }]), new Map())).toBe(false)
    expect(isInStock(product([]), new Map())).toBe(false)
  })
})
