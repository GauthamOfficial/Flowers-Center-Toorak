import { model } from "@medusajs/framework/utils"

// Last known public handle per catalogue record, used to redirect old URLs after a rename.
export const FloristHandleRecord = model.define("florist_handle_record", {
  id: model.id({ prefix: "flhandle" }).primaryKey(),
  entity: model.enum(["product", "collection"]),
  entity_id: model.text(),
  handle: model.text(),
}).indexes([{ on: ["entity", "entity_id"], unique: true }])
