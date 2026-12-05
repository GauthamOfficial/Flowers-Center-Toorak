export async function adminRequest<T>(path: string, body?: object): Promise<T> {
  const response = await fetch(path, body ? {
    method: "POST", credentials: "same-origin",
    headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  } : { credentials: "same-origin" })
  const data = await response.json()
  if (!response.ok) {
    throw new Error(data.message ?? "The request could not be completed.")
  }
  return data
}

export const stringField = (form: FormData, key: string) => String(form.get(key) ?? "").trim()
export const listField = (form: FormData, key: string) =>
  stringField(form, key).split(",").map((value) => value.trim()).filter(Boolean)
