import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { reconcileBooking } from "../modules/florist-fulfillment/reconcile"

export default async function floristBooking({ event, container }: SubscriberArgs<{ id: string }>) {
  await reconcileBooking(container, event.data.id)
}

export const config: SubscriberConfig = { event: "order.placed" }
