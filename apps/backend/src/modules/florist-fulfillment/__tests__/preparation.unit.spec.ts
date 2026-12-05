import { preparationCsv } from "../preparation"

describe("florist preparation export", () => {
  it("neutralizes spreadsheet formulas and escapes quoted catalogue fields", () => {
    const csv = preparationCsv([{
      order_number: "21", date: "2026-12-02", slot: "13:00", method: "delivery", operation: "pending", label: null,
      items: [{ title: "  =A1\n+1", variant: 'Seasonal "Large"', sku: "\t-A1", quantity: 2, gift: true }],
    }])
    expect(csv).toContain(`"'  =A1 +1","Seasonal ""Large""","'\t-A1","2","Yes"`)
    expect(csv.split("\r\n")).toHaveLength(3)
  })
})
