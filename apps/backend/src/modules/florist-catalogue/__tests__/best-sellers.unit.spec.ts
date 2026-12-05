import { unitsByProduct } from "../best-sellers"

describe("unitsByProduct", () => {
  it("counts units on paid orders and skips cancelled, draft, archived and unpaid orders", () => {
    const paid = [{ captured_amount: 50 }]
    const units = unitsByProduct([
      { status: "completed", payment_collections: paid, items: [
        { product_id: "prod_a", quantity: 2 }, { product_id: "prod_b", quantity: 1 }, { product_id: "prod_a", quantity: 1 },
      ] },
      { status: "pending", payment_collections: paid, items: [{ product_id: "prod_b", quantity: 3 }] },
      { status: "canceled", payment_collections: paid, items: [{ product_id: "prod_a", quantity: 9 }] },
      { status: "draft", payment_collections: paid, items: [{ product_id: "prod_a", quantity: 9 }] },
      { status: "archived", payment_collections: paid, items: [{ product_id: "prod_a", quantity: 9 }] },
      { status: "pending", payment_collections: [{ captured_amount: 0 }], items: [{ product_id: "prod_a", quantity: 9 }] },
      { status: "pending", payment_collections: [], items: [{ product_id: "prod_a", quantity: 9 }] },
    ])
    expect(Object.fromEntries(units)).toEqual({ prod_a: 3, prod_b: 4 })
  })
})
