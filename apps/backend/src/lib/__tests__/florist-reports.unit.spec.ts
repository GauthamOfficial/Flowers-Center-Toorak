import { capacityUtilisation, csvCell, datesBetween, melbourneRange, summarizeSales, toCsv, type ReportOrder } from "../florist-reports"

describe("csvCell", () => {
  it("neutralises spreadsheet formulas", () => {
    expect(csvCell("=HYPERLINK(\"http://x\")")).toBe("\"'=HYPERLINK(\"\"http://x\"\")\"")
    expect(csvCell("+61 400 000 000")).toBe("\"'+61 400 000 000\"")
    expect(csvCell("@SUM(A1)")).toBe("\"'@SUM(A1)\"")
    expect(csvCell("-2+3")).toBe("\"'-2+3\"")
    expect(csvCell("\tcmd")).toBe("\"'\tcmd\"")
  })

  it("keeps numbers, including negative amounts, as numbers", () => {
    expect(csvCell(-12.5)).toBe("-12.5")
    expect(csvCell("-12.50")).toBe("-12.50")
    expect(csvCell(0)).toBe("0")
  })

  it("quotes separators and empties nullish values", () => {
    expect(csvCell("Roses, large")).toBe("\"Roses, large\"")
    expect(csvCell("line\nbreak")).toBe("\"line\nbreak\"")
    expect(csvCell(null)).toBe("")
    expect(toCsv(["a", "b"], [[1, "x,y"]])).toBe("a,b\r\n1,\"x,y\"\r\n")
  })
})

describe("melbourneRange", () => {
  it("uses AEDT midnight in summer", () => {
    const { start, end } = melbourneRange("2027-01-10", "2027-01-10")
    expect(start.toISOString()).toBe("2027-01-09T13:00:00.000Z")
    expect(end.toISOString()).toBe("2027-01-10T13:00:00.000Z")
  })

  it("spans the April daylight-saving change as a 25 hour day", () => {
    const { start, end } = melbourneRange("2027-04-04", "2027-04-04")
    expect(start.toISOString()).toBe("2027-04-03T13:00:00.000Z")
    expect(end.toISOString()).toBe("2027-04-04T14:00:00.000Z")
  })

  it("lists each calendar date once", () => {
    expect(datesBetween("2027-10-02", "2027-10-04")).toEqual(["2027-10-02", "2027-10-03", "2027-10-04"])
  })
})

const order = (overrides: Partial<ReportOrder>): ReportOrder => ({
  id: "order_1", status: "completed", created_at: "2027-01-10T01:00:00Z", currency_code: "aud",
  item_subtotal: 100, discount_total: 10, shipping_total: 15, tax_total: 9.55, total: 105,
  items: [{ variant_id: "v1", product_title: "Seasonal bouquet", variant_title: "Large", variant_sku: "SB-L", quantity: 1, total: 90 }],
  payment_collections: [{ captured_amount: 105, refunded_amount: 0 }],
  ...overrides,
})

describe("summarizeSales", () => {
  it("separates merchandise, discounts, delivery, tax and net captured", () => {
    const summary = summarizeSales([
      order({ promotion_codes: ["SPRING"] }),
      order({ id: "order_2", total: 55, items: [{ variant_id: "v1", quantity: 2, total: 50, product_title: "Seasonal bouquet", variant_title: "Large", variant_sku: "SB-L" }],
        payment_collections: [{ captured_amount: 55, refunded_amount: 20.1 }], promotion_codes: ["SPRING", "SPRING"] }),
      order({ id: "order_3", status: "canceled", payment_collections: [{ captured_amount: 30, refunded_amount: 30 }] }),
    ])
    expect(summary).toMatchObject({
      orders: 2, excluded_orders: 1, paid_orders: 2,
      merchandise: "200.00", discounts: "20.00", delivery: "30.00", tax: "19.10", order_total: "160.00",
      captured: "190.00", refunded: "50.10", net_captured: "139.90", refunded_orders: 2,
      average_order_value: "80.00",
    })
    expect(summary.products).toEqual([{ label: "Seasonal bouquet · Large", sku: "SB-L", units: 3, revenue: "140.00" }])
    expect(summary.promotions).toEqual([{ code: "SPRING", orders: 2 }])
  })

  it("avoids floating point drift on cent amounts", () => {
    const summary = summarizeSales([order({ total: 0.1 }), order({ id: "order_2", total: 0.2 })])
    expect(summary.order_total).toBe("0.30")
  })
})

describe("capacityUtilisation", () => {
  it("counts offered capacity on open days and honours overrides", () => {
    const [result] = capacityUtilisation(
      [{ id: "r1", name: "Toorak", method: "delivery", weekdays: [1, 2], capacity: 10 }],
      [
        { rule_id: "r1", date: "2027-01-12", closed: true, capacity: null, slots: null },
        { rule_id: "r1", date: "2027-01-16", closed: false, capacity: 4, slots: ["10:00"] },
      ],
      [
        { rule_id: "r1", date: "2027-01-11", state: "booked" },
        { rule_id: "r1", date: "2027-01-11", state: "payment_pending" },
        { rule_id: "r1", date: "2027-01-16", state: "booked" },
      ],
      datesBetween("2027-01-11", "2027-01-17"),
    )
    expect(result).toMatchObject({ offered: 14, booked: 2, payment_pending: 1, utilisation: 14.3 })
  })
})
