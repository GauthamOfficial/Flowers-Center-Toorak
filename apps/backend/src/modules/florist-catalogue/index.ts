import { Module } from "@medusajs/framework/utils"
import FloristCatalogueService from "./service"

export const FLORIST_CATALOGUE_MODULE = "floristCatalogue"

export default Module(FLORIST_CATALOGUE_MODULE, {
  service: FloristCatalogueService,
})
