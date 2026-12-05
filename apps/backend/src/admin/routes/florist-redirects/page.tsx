import { defineRouteConfig } from "@medusajs/admin-sdk"
import { ArrowPath } from "@medusajs/icons"
import { Button, Container, Heading, Input, Text } from "@medusajs/ui"
import { useMutation, useQuery } from "@tanstack/react-query"
import { useState, type FormEvent } from "react"
import { adminRequest, stringField } from "../../lib/requests"

type Redirect = { id: string; source_path: string; target_path: string; origin: "manual" | "handle_change" }
type Page = { redirects: Redirect[]; count: number }
const endpoint = "/admin/florist/redirects"

const FloristRedirects = () => {
  const [offset, setOffset] = useState(0)
  const list = useQuery({
    queryKey: ["florist-redirects", offset],
    queryFn: () => adminRequest<Page>(`${endpoint}?offset=${offset}`),
    retry: false,
  })
  const save = useMutation({
    mutationFn: (body: object) => adminRequest(endpoint, body),
    onSuccess: () => { void list.refetch() },
  })
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    save.mutate({ action: "save", source_path: stringField(form, "source_path"), target_path: stringField(form, "target_path") })
    event.currentTarget.reset()
  }
  return (
    <Container className="space-y-5">
      <Heading level="h1">Redirects</Heading>
      <Text size="small">
        Send visitors and search engines from an old storefront address to its replacement with a permanent redirect.
        Renamed products and collections are redirected automatically. Paths start with a slash and leave out the
        country, for example /products/spring-bouquet.
      </Text>
      <form className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end" onSubmit={submit}>
        <label className="grid gap-1">Old path<Input name="source_path" placeholder="/products/old-name" required maxLength={200} /></label>
        <label className="grid gap-1">New path<Input name="target_path" placeholder="/products/new-name" required maxLength={200} /></label>
        <Button type="submit" isLoading={save.isPending}>Save redirect</Button>
      </form>
      {save.error && <Text role="alert">{save.error.message}</Text>}
      {list.error && <Text role="alert">{list.error.message}</Text>}
      {list.data?.count === 0 && <Text>No active redirects.</Text>}
      <ul className="divide-y">
        {list.data?.redirects.map((redirect) => (
          <li key={redirect.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
            <Text className="break-all">
              {redirect.source_path} → {redirect.target_path}
              {redirect.origin === "handle_change" && <span className="text-ui-fg-subtle"> · automatic</span>}
            </Text>
            <Button size="small" variant="secondary" isLoading={save.isPending}
              onClick={() => {
                if (window.confirm(`Stop redirecting ${redirect.source_path}? Visitors to it will see a not found page.`)) {
                  save.mutate({ action: "disable", source_path: redirect.source_path })
                }
              }}>Remove</Button>
          </li>
        ))}
      </ul>
      {list.data && list.data.count > 50 && (
        <div className="flex gap-3">
          <Button size="small" variant="secondary" disabled={offset === 0} onClick={() => setOffset(offset - 50)}>Previous</Button>
          <Button size="small" variant="secondary" disabled={offset + 50 >= list.data.count} onClick={() => setOffset(offset + 50)}>Next</Button>
        </div>
      )}
    </Container>
  )
}

export const config = defineRouteConfig({ label: "Florist redirects", icon: ArrowPath })
export default FloristRedirects
