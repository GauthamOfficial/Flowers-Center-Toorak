import { Module } from "@medusajs/framework/utils"
import FloristContentService from "./service"

export const FLORIST_CONTENT = "floristContent"
export default Module(FLORIST_CONTENT, { service: FloristContentService })
