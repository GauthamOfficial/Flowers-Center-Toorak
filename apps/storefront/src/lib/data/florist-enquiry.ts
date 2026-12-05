"use server"

import { sdk } from "@lib/config"

export async function sendFloristEnquiry(handle: string, _state: { message?: string; success?: boolean }, form: FormData): Promise<{ message?: string; success?: boolean }> {
  const text = (field: string) => String(form.get(field) ?? "").trim()
  if (form.get("consent") !== "yes") {
    return { message: "Confirm that the store can contact you about your enquiry." }
  }

  try {
    await sdk.client.fetch("/store/florist/enquiries", {
      method: "POST", cache: "no-store",
      body: {
        name: text("name"), email: text("email"), phone: text("phone") || null,
        service_handle: handle, event_date: text("event_date") || null,
        message: text("message"), consent: true, website: text("website"),
      },
    })
    return { success: true, message: "Your enquiry has been sent." }
  } catch (error) {
    return { message: error instanceof Error ? error.message : "Your enquiry could not be sent." }
  }
}
