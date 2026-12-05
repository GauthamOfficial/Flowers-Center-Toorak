import type {
  ExecArgs,
  IFulfillmentModuleService,
  ILockingModule,
} from "@medusajs/framework/types"
import {
  ContainerRegistrationKeys,
  MedusaError,
  Modules,
  ProductStatus,
} from "@medusajs/framework/utils"
import {
  createApiKeysWorkflow,
  createInventoryLevelsWorkflow,
  createLocationFulfillmentSetWorkflow,
  createProductCategoriesWorkflow,
  createProductsWorkflow,
  createRegionsWorkflow,
  createSalesChannelsWorkflow,
  createServiceZonesWorkflow,
  createShippingOptionsWorkflow,
  createShippingProfilesWorkflow,
  createStockLocationsWorkflow,
  createStoresWorkflow,
  createTaxRegionsWorkflow,
  linkSalesChannelsToApiKeyWorkflow,
  linkSalesChannelsToStockLocationWorkflow,
  updateRegionsWorkflow,
  updateStockLocationsWorkflow,
  updateStoresWorkflow,
} from "@medusajs/medusa/core-flows"
import {
  STRIPE_TEST_PROVIDER_ID,
  SYSTEM_PAYMENT_PROVIDER_ID,
} from "../lib/stripe-test-config"
import { FLORIST_CATALOGUE_MODULE } from "../modules/florist-catalogue"
import type FloristCatalogueService from "../modules/florist-catalogue/service"
import { FLORIST_RATE_PROVIDER_ID } from "../modules/florist-rate/provider-id"
import { saveFloristProfileWorkflow } from "../workflows/save-florist-profile"

const names = {
  channel: "Flowers Center Toorak AU Demo",
  key: "Flowers Center Toorak AU Demo Storefront",
  region: "Australia (Florist Demo)",
  location: "Melbourne Demo Studio",
  profile: "Florist Demo Shipping",
  fulfillmentSet: "Melbourne Demo Delivery",
  zone: "Australia Demo",
  shipping: "Demo Delivery",
  calculatedShipping: "Demo Calculated Delivery",
  pickup: "Demo Studio Pickup",
  category: "Florist Demo",
}

const demoMetadata = { florist_au_demo: true }
const manualFulfillment = "manual_manual"

export default async function seedAuDemo({ container }: ExecArgs) {
  if (process.env.NODE_ENV === "production" || process.env.SEED_AU_DEMO !== "true") {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Run the AU demo seed with SEED_AU_DEMO=true in a development database.")
  }

  const locking = container.resolve<ILockingModule>(Modules.LOCKING)
  await locking.execute("flowers-au-demo-seed", async () => {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const link = container.resolve(ContainerRegistrationKeys.LINK)
    const fulfillment = container.resolve<IFulfillmentModuleService>(
      Modules.FULFILLMENT
    )
    const logger = container.resolve(ContainerRegistrationKeys.LOGGER)

    const { data: regions } = await query.graph({
      entity: "region",
      fields: ["id", "name", "currency_code", "metadata", "countries.iso_2", "payment_providers.id"],
    })
    const existingRegion = regions.find((region) =>
      region.countries?.some((country) => country?.iso_2 === "au")
    )
    if (
      existingRegion &&
      (existingRegion.metadata?.florist_au_demo !== true ||
        existingRegion.currency_code !== "aud")
    ) {
      throw new MedusaError(MedusaError.Types.CONFLICT, "This database already has an Australian region outside the demo seed.")
    }

    const paymentProviders = process.env.STRIPE_TEST_SECRET_KEY
      ? [STRIPE_TEST_PROVIDER_ID]
      : [SYSTEM_PAYMENT_PROVIDER_ID]
    const region = existingRegion ?? (
      await createRegionsWorkflow(container).run({
        input: { regions: [{
          name: names.region,
          currency_code: "aud",
          countries: ["au"],
          automatic_taxes: false,
          payment_providers: paymentProviders,
          metadata: demoMetadata,
        }] },
      })
    ).result[0]
    if (existingRegion) {
      const current = existingRegion.payment_providers?.flatMap(
        (provider) => provider?.id ? [provider.id] : []
      ) ?? []
      if (current.length !== 1 || current[0] !== paymentProviders[0]) {
        await updateRegionsWorkflow(container).run({
          input: {
            selector: { id: region.id },
            update: { payment_providers: paymentProviders },
          },
        })
      }
    }

    const { data: channels } = await query.graph({
      entity: "sales_channel",
      fields: ["id"],
      filters: { name: names.channel },
    })
    const channel = channels[0] ?? (
      await createSalesChannelsWorkflow(container).run({
        input: { salesChannelsData: [{ name: names.channel }] },
      })
    ).result[0]

    const { data: keys } = await query.graph({
      entity: "api_key",
      fields: ["id", "sales_channels.id"],
      filters: { title: names.key, type: "publishable" },
    })
    const key = keys[0] ?? (
      await createApiKeysWorkflow(container).run({
        input: { api_keys: [{ title: names.key, type: "publishable", created_by: "" }] },
      })
    ).result[0]
    const keyChannels = keys[0]?.sales_channels ?? []
    if (keyChannels.some((linked) => linked?.id !== channel.id)) {
      throw new MedusaError(MedusaError.Types.CONFLICT, "The AU demo key is linked to another sales channel.")
    }
    if (!keyChannels.length) {
      await linkSalesChannelsToApiKeyWorkflow(container).run({
        input: { id: key.id, add: [channel.id] },
      })
    }

    const { data: stores } = await query.graph({
      entity: "store",
      fields: ["id", "default_sales_channel_id", "supported_currencies.*"],
    })
    const store = stores[0]
    if (!store) {
      await createStoresWorkflow(container).run({
        input: { stores: [{
          name: "Flowers Center Toorak",
          supported_currencies: [{ currency_code: "aud", is_default: true }],
          default_sales_channel_id: channel.id,
        }] },
      })
    } else if (!store.supported_currencies?.some((currency) => currency?.currency_code === "aud")) {
      const supportedCurrencies = (store.supported_currencies ?? []).flatMap((currency) => {
        if (!currency) {
          return []
        }
        const inclusive = "is_tax_inclusive" in currency ? currency.is_tax_inclusive : undefined
        return [{
          currency_code: currency.currency_code,
          is_default: currency.is_default,
          ...(typeof inclusive === "boolean" && { is_tax_inclusive: inclusive }),
        }]
      })
      await updateStoresWorkflow(container).run({
        input: {
          selector: { id: store.id },
          update: { supported_currencies: [
            ...supportedCurrencies,
            { currency_code: "aud", is_default: !supportedCurrencies.some((currency) => currency.is_default) },
          ] },
        },
      })
    }

    const { data: taxRegions } = await query.graph({
      entity: "tax_region",
      fields: ["id", "province_code"],
      filters: { country_code: "au" },
    })
    if (!taxRegions.some((taxRegion) => !taxRegion.province_code)) {
      await createTaxRegionsWorkflow(container).run({
        input: [{ country_code: "au", provider_id: "tp_system" }],
      })
    }

    const { data: locations } = await query.graph({
      entity: "stock_location",
      fields: ["id", "address.*", "sales_channels.id", "fulfillment_providers.id", "fulfillment_sets.id", "fulfillment_sets.name"],
      filters: { name: names.location },
    })
    const location = locations[0] ?? (
      await createStockLocationsWorkflow(container).run({
        input: { locations: [{
          name: names.location,
          address: { address_1: "Demo only", city: "Melbourne", country_code: "AU", postal_code: "3142", province: "VIC" },
        }] },
      })
    ).result[0]
    const oldAddress = locations[0]?.address
    if (oldAddress?.address_1 === "Demo only" && !oldAddress.postal_code) {
      await updateStockLocationsWorkflow(container).run({
        input: { selector: { id: location.id }, update: {
          address: { address_1: "Demo only", city: "Melbourne", country_code: "AU", postal_code: "3142", province: "VIC" },
        } },
      })
    }
    if (!locations[0]?.sales_channels?.some((linked) => linked?.id === channel.id)) {
      await linkSalesChannelsToStockLocationWorkflow(container).run({
        input: { id: location.id, add: [channel.id] },
      })
    }
    for (const providerId of [manualFulfillment, FLORIST_RATE_PROVIDER_ID]) {
      if (!locations[0]?.fulfillment_providers?.some((provider) => provider?.id === providerId)) {
        await link.create({
          [Modules.STOCK_LOCATION]: { stock_location_id: location.id },
          [Modules.FULFILLMENT]: { fulfillment_provider_id: providerId },
        })
      }
    }

    let fulfillmentSetId = locations[0]?.fulfillment_sets?.find(
      (set) => set?.name === names.fulfillmentSet
    )?.id
    if (!fulfillmentSetId) {
      await createLocationFulfillmentSetWorkflow(container).run({
        input: {
          location_id: location.id,
          fulfillment_set_data: { name: names.fulfillmentSet, type: "shipping" },
        },
      })
      const [set] = await fulfillment.listFulfillmentSets({ name: names.fulfillmentSet })
      fulfillmentSetId = set.id
    }

    const [existingZone] = await fulfillment.listServiceZones({
      fulfillment_set: { id: fulfillmentSetId },
      name: names.zone,
    })
    const zone = existingZone ?? (
      await createServiceZonesWorkflow(container).run({
        input: { data: [{
          fulfillment_set_id: fulfillmentSetId,
          name: names.zone,
          geo_zones: [{ type: "country", country_code: "au" }],
        }] },
      })
    ).result[0]

    const [existingProfile] = await fulfillment.listShippingProfiles({ name: names.profile })
    const profile = existingProfile ?? (
      await createShippingProfilesWorkflow(container).run({
        input: { data: [{ name: names.profile, type: "default" }] },
      })
    ).result[0]
    const [existingShipping] = await fulfillment.listShippingOptions({
      service_zone: { id: zone.id },
      name: names.shipping,
    })
    if (!existingShipping) {
      await createShippingOptionsWorkflow(container).run({
        input: [{
          name: names.shipping,
          price_type: "flat",
          provider_id: manualFulfillment,
          service_zone_id: zone.id,
          shipping_profile_id: profile.id,
          type: { label: "Demo delivery", description: "Synthetic checkout only.", code: "au-demo-delivery" },
          prices: [{ currency_code: "aud", amount: 12.5 }],
          rules: [
            { attribute: "enabled_in_store", value: "true", operator: "eq" },
            { attribute: "is_return", value: "false", operator: "eq" },
          ],
        }],
      })
    }
    const [calculatedShipping] = await fulfillment.listShippingOptions({
      service_zone: { id: zone.id }, name: names.calculatedShipping,
    })
    if (!calculatedShipping) {
      await createShippingOptionsWorkflow(container).run({
        input: [{
          name: names.calculatedShipping,
          price_type: "calculated",
          provider_id: FLORIST_RATE_PROVIDER_ID,
          service_zone_id: zone.id,
          shipping_profile_id: profile.id,
          type: { label: "Demo calculated delivery", description: "Synthetic date-based delivery.", code: "au-demo-calculated-delivery" },
          data: { id: "florist-rate" },
          rules: [
            { attribute: "enabled_in_store", value: "true", operator: "eq" },
            { attribute: "is_return", value: "false", operator: "eq" },
          ],
        }],
      })
    }
    let pickupSetId = locations[0]?.fulfillment_sets?.find((set) => set?.name === names.pickup)?.id
    if (!pickupSetId) {
      await createLocationFulfillmentSetWorkflow(container).run({
        input: { location_id: location.id, fulfillment_set_data: { name: names.pickup, type: "pickup" } },
      })
      const [set] = await fulfillment.listFulfillmentSets({ name: names.pickup })
      pickupSetId = set.id
    }
    const [existingPickupZone] = await fulfillment.listServiceZones({
      fulfillment_set: { id: pickupSetId }, name: names.pickup,
    })
    const pickupZone = existingPickupZone ?? (await createServiceZonesWorkflow(container).run({
      input: { data: [{
        fulfillment_set_id: pickupSetId, name: names.pickup,
        geo_zones: [{ type: "country", country_code: "au" }],
      }] },
    })).result[0]
    const [existingPickup] = await fulfillment.listShippingOptions({
      service_zone: { id: pickupZone.id }, name: names.pickup,
    })
    if (!existingPickup) {
      await createShippingOptionsWorkflow(container).run({
        input: [{
          name: names.pickup, price_type: "flat", provider_id: manualFulfillment,
          service_zone_id: pickupZone.id, shipping_profile_id: profile.id,
          type: { label: "Demo pickup", description: "Synthetic in-store pickup.", code: "au-demo-pickup" },
          prices: [{ currency_code: "aud", amount: 0 }],
          rules: [
            { attribute: "enabled_in_store", value: "true", operator: "eq" },
            { attribute: "is_return", value: "false", operator: "eq" },
          ],
        }],
      })
    }

    const { data: categories } = await query.graph({
      entity: "product_category",
      fields: ["id"],
      filters: { handle: "florist-au-demo" },
    })
    const category = categories[0] ?? (
      await createProductCategoriesWorkflow(container).run({
        input: { product_categories: [{ name: names.category, handle: "florist-au-demo", is_active: true }] },
      })
    ).result[0]

    const fixtures = [
      {
        title: "Demo Seasonal Bouquet",
        handle: "florist-au-demo-seasonal-bouquet",
        option: "Size",
        variants: [
          { title: "Standard", sku: "FCT-DEMO-BOUQUET-S", amount: 65 },
          { title: "Deluxe", sku: "FCT-DEMO-BOUQUET-D", amount: 95 },
        ],
      },
      {
        title: "Demo Ceramic Vase",
        handle: "florist-au-demo-ceramic-vase",
        option: "Finish",
        variants: [{ title: "Ivory", sku: "FCT-DEMO-VASE-I", amount: 24 }],
      },
    ]
    for (const fixture of fixtures) {
      const { data: products } = await query.graph({
        entity: "product",
        fields: ["id", "metadata"],
        filters: { handle: fixture.handle },
      })
      if (products[0] && products[0].metadata?.florist_au_demo !== true) {
        throw new MedusaError(MedusaError.Types.CONFLICT, "A non-demo product already uses a florist demo handle.")
      }
      if (products.length) {
        continue
      }

      await createProductsWorkflow(container).run({
        input: { products: [{
          title: fixture.title,
          handle: fixture.handle,
          description: "Synthetic product for Australian checkout testing.",
          status: ProductStatus.PUBLISHED,
          metadata: demoMetadata,
          category_ids: [category.id],
          shipping_profile_id: profile.id,
          sales_channels: [{ id: channel.id }],
          options: [{ title: fixture.option, values: fixture.variants.map(({ title }) => title) }],
          variants: fixture.variants.map(({ title, sku, amount }) => ({
            title,
            sku,
            manage_inventory: true,
            allow_backorder: false,
            options: { [fixture.option]: title },
            prices: [{ currency_code: "aud", amount }],
          })),
        }] },
      })
    }

    const { data: items } = await query.graph({
      entity: "inventory_item",
      fields: ["id", "location_levels.location_id"],
      filters: { sku: fixtures.flatMap((fixture) => fixture.variants.map(({ sku }) => sku)) },
    })
    const inventoryLevels = items
      .filter((item) => !item.location_levels?.some((level) => level?.location_id === location.id))
      .map((item) => ({ inventory_item_id: item.id, location_id: location.id, stocked_quantity: 12 }))
    if (inventoryLevels.length) {
      await createInventoryLevelsWorkflow(container).run({
        input: { inventory_levels: inventoryLevels },
      })
    }

    const { data: [bouquet] } = await query.graph({
      entity: "product",
      fields: ["id"],
      filters: { handle: fixtures[0].handle },
    })
    const { data: [vaseVariant] } = await query.graph({
      entity: "product_variant",
      fields: ["id"],
      filters: { sku: fixtures[1].variants[0].sku },
    })
    const catalogue = container.resolve<FloristCatalogueService>(FLORIST_CATALOGUE_MODULE)
    if (!(await catalogue.listFloristProductProfiles({ product_id: bouquet.id })).length) {
      await saveFloristProfileWorkflow(container).run({
        input: {
          product_id: bouquet.id,
          profile: {
            flower_types: ["Seasonal stems"],
            occasions: ["Birthday", "Thank you"],
            colours: [],
            curated_groups: ["Seasonal flowers", "Florist's pick"],
            care_instructions: null,
            seasonal_substitution_notes: null,
            lead_time_hours: null,
            gift_variant_ids: [vaseVariant.id],
          },
        },
      })
    }

    logger.info(`AU demo ready. In Admin, use the "${names.key}" publishable key for the storefront.`)
  }, { timeout: 30 })
}
