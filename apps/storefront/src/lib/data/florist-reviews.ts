"use server"

import { sdk } from "@lib/config"
import { getAuthHeaders } from "./cookies"

export async function submitFloristReview(
  orderId: string,
  itemId: string,
  _state: { message?: string; success?: boolean },
  form: FormData
): Promise<{ message?: string; success?: boolean }> {
  const headers = await getAuthHeaders()
  if (!headers.authorization) {
    return { message: "Sign in to review a purchase." }
  }

  try {
    await sdk.client.fetch("/store/florist/reviews", {
      method: "POST",
      cache: "no-store",
      headers,
      body: {
        order_id: orderId,
        order_item_id: itemId,
        rating: Number(form.get("rating")),
        title: String(form.get("title") ?? ""),
        body: String(form.get("body") ?? ""),
      },
    })
    return { success: true, message: "Thanks. Your review is awaiting moderation." }
  } catch (error) {
    return { message: error instanceof Error ? error.message : "Your review could not be saved." }
  }
}
