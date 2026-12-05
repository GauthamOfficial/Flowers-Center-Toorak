type MedusaError = {
  response?: {
    data?: { message?: string } | string
  }
  request?: unknown
  message?: string
}

export default function medusaError(error: unknown): never {
  const err = error as MedusaError | null
  const data = err?.response?.data
  if (data && typeof data === "object" && typeof data.message === "string") {
    throw new Error(data.message)
  }
  const fallback = "The store could not complete this request. Please try again."
  throw new Error(err?.request || err?.response ? fallback : err?.message || fallback)
}
