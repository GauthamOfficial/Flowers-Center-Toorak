import { model } from "@medusajs/framework/utils"

/** An image in the Admin media library. The file itself is stored by the File Module as WebP. */
export const FloristMediaAsset = model.define("florist_media_asset", {
  id: model.id({ prefix: "flmed" }).primaryKey(),
  file_id: model.text().unique(),
  url: model.text().unique(),
  filename: model.text().searchable(),
  alt: model.text().searchable(),
  width: model.number(),
  height: model.number(),
  size: model.number(),
  mime_type: model.text(),
  created_by: model.text(),
}).indexes([{ on: ["created_at"] }])
