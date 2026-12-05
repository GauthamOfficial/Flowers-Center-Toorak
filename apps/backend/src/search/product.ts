import type { SearchTypes } from "@medusajs/framework/types";
import {
  defineSearchIndex,
  graphConsume,
  graphSeed,
  search,
} from "@medusajs/framework/utils";

import { ProductOptionRow, toOptionValues } from "./helpers/option-values";
import { loadPricing, priceFields, toProductPricing } from "./helpers/pricing";
import { resolveProductIds } from "./helpers/resolve-product-ids";
import { loadStock } from "./helpers/stock";

const PRODUCT_GRAPH_FIELDS = [
  "id",
  "title",
  "description",
  "handle",
  "thumbnail",
  "status",
  "created_at",
  "sales_channels.id",
  "categories.name",
  "tags.value",
  "options.title",
  "options.values.value",
  "variants.sku",
  "variants.id",
  "variants.manage_inventory",
  "variants.allow_backorder",
  "florist_product_profile.flower_types",
  "florist_product_profile.occasions",
  "florist_product_profile.colours",
  "florist_product_profile.curated_groups",
];

type ProductRow = {
  id: string;
  title?: string | null;
  description?: string | null;
  handle?: string | null;
  thumbnail?: string | null;
  status?: string | null;
  created_at?: string | Date | null;
  deleted_at?: string | Date | null;
  sales_channels?: ({ id?: string | null } | null)[] | null;
  categories?: ({ name?: string | null } | null)[] | null;
  tags?: ({ value?: string | null } | null)[] | null;
  options?: ProductOptionRow[] | null;
  variants?: ({
    sku?: string | null;
    id?: string | null;
    manage_inventory?: boolean | null;
    allow_backorder?: boolean | null;
  } | null)[] | null;
  florist_product_profile?: {
    flower_types?: string[];
    occasions?: string[];
    colours?: string[];
    curated_groups?: string[];
  } | null;
};

const productFields = search.define({
  id: search.keyword().filterable().retrievable(),
  // Read by `/store/search` to scope the index; never returned to hits.
  status: search.keyword().filterable().retrievable(false),
  sales_channel_ids: search.keyword().array().filterable().retrievable(false),
  title: search.text().searchable({ weight: 3 }).sortable().retrievable(),
  description: search.text().searchable({ weight: 1 }),
  handle: search.keyword().retrievable(),
  // Returned on hits only: never filtered, sorted or faceted on.
  thumbnail: search.keyword().retrievable(),
  created_at: search.date().sortable().retrievable(),
  // Paid, non-cancelled units over the best-seller window. Used only for sorting.
  units_sold: search.integer().sortable().retrievable(false),
  // At least one variant can be bought in the product's sales channel. Used by the "In stock only" filter.
  in_stock: search.boolean().filterable().facetable().retrievable(false),
  category: search.keyword().array().filterable().facetable().retrievable(),
  labels: search.keyword().array().filterable().facetable().retrievable(),
  flower_types: search.keyword().array().searchable({ weight: 2 }).filterable().facetable().retrievable(),
  occasions: search.keyword().array().searchable({ weight: 2 }).filterable().facetable().retrievable(),
  colours: search.keyword().array().filterable().facetable().retrievable(),
  curated_groups: search.keyword().array().filterable().facetable().retrievable(),
  sku: search.keyword().array().searchable({ weight: 2 }),
  option_values: search
    .keyword()
    .array()
    .searchable({ weight: 2 })
    .filterable()
    .facetable()
    .retrievable(),
  ...priceFields,
});

type ProductDocument = SearchTypes.InferSearchDocumentType<
  typeof productFields
>;

function toDocument(
  product: ProductRow,
  pricing: Parameters<typeof toProductPricing>[0],
  unitsSold: number,
  inStock: boolean,
): ProductDocument {
  const category = (product.categories ?? [])
    .map((productCategory) => productCategory?.name?.trim())
    .filter((name): name is string => Boolean(name));
  const labels = (product.tags ?? [])
    .map((tag) => tag?.value?.trim())
    .filter((value): value is string => Boolean(value));
  const salesChannelIds = (product.sales_channels ?? [])
    .map((salesChannel) => salesChannel?.id?.trim())
    .filter((id): id is string => Boolean(id));

  return {
    id: product.id,
    status: product.status ?? null,
    sales_channel_ids: salesChannelIds,
    title: product.title ?? null,
    description: product.description ?? null,
    handle: product.handle ?? null,
    thumbnail: product.thumbnail ?? null,
    created_at: product.created_at ?? null,
    units_sold: unitsSold,
    in_stock: inStock,
    category,
    labels,
    flower_types: product.florist_product_profile?.flower_types ?? [],
    occasions: product.florist_product_profile?.occasions ?? [],
    colours: product.florist_product_profile?.colours ?? [],
    curated_groups: product.florist_product_profile?.curated_groups ?? [],
    sku: (product.variants ?? []).flatMap((variant) => variant?.sku ? [variant.sku] : []),
    option_values: toOptionValues(product.options),
    ...toProductPricing(pricing),
  };
}

/**
 * A row that returns no document leaves
 * the index: the helpers turn it into a delete on `consume` and on the
 * catch-up pass.
 */
const source = {
  fields: PRODUCT_GRAPH_FIELDS,
  transform: async (
    rows: ProductRow[],
    context: SearchTypes.SearchIngestionContext,
  ) => {
    const ids = rows.map((row) => row.id);
    // Read directly rather than through a product link: a second read-only link
    // into the florist catalogue module collides with the profile link.
    const [pricing, { data: sales }, stock] = await Promise.all([
      loadPricing(ids, context),
      ids.length
        ? context.container.query.graph({
            entity: "florist_product_sales",
            fields: ["product_id", "units"],
            filters: { product_id: ids },
          })
        : Promise.resolve({ data: [] as { product_id: string; units: number }[] }),
      loadStock(rows, context.container.query),
    ]);
    const units = new Map(sales.map((row) => [row.product_id, row.units]));

    return rows.map((row) =>
      toDocument(row, pricing.get(row.id), units.get(row.id) ?? 0, stock.get(row.id) ?? false),
    );
  },
};

/**
 * Everything a document is built from, so a change to any of it re-indexes the
 * products it touches. Only `product.deleted` removes documents: a deleted
 * variant, option, tag or category means the product has to be re-read.
 *
 * TODO: price lists emit no events (create, update, delete, batch prices).
 * TODO: price lists crossing their start or end date change prices silently.
 * TODO: linkProductsToSalesChannelWorkflow emits nothing.
 * TODO: batchLinkProductsToCategoryWorkflow emits nothing.
 * TODO: upsertVariantPricesWorkflow emits nothing when called directly.
 */
const PRODUCT_EVENTS = [
  "florist-product-profile.updated",
  "florist-product-sales.updated",
  "product.created",
  "product.updated",
  "product.deleted",
  "product-variant.created",
  "product-variant.updated",
  "product-variant.deleted",
  "product-option.created",
  "product-option.updated",
  "product-option.deleted",
  "product-option-value.updated",
  "product-option-value.deleted",
  "product-tag.updated",
  "product-tag.deleted",
  "product-category.updated",
  "product-category.deleted",
  "sales-channel.deleted",
  // Stock changes: levels, and reservations, which change available quantity
  // without touching the level.
  "inventory.inventory-level.created",
  "inventory.inventory-level.updated",
  "inventory.inventory-level.deleted",
  "inventory.reservation-item.created",
  "inventory.reservation-item.updated",
  "inventory.reservation-item.deleted",
];

export default defineSearchIndex({
  name: "product",
  entity: "product",
  primary_key: "id",
  fields: productFields,
  settings: {
    typo_tolerance: { enabled: true },
  },
  events: PRODUCT_EVENTS,
  consume: graphConsume<typeof productFields, ProductRow>({
    ...source,
    resolve_ids: resolveProductIds,
    is_delete: (event) => event.name === "product.deleted",
  }),
  seed: graphSeed<typeof productFields, ProductRow>(source),
});
