import { Module } from "@medusajs/framework/utils"
import FloristFulfillmentService from "./service"

export const FLORIST_FULFILLMENT = "floristFulfillment"

export default Module(FLORIST_FULFILLMENT, { service: FloristFulfillmentService })
