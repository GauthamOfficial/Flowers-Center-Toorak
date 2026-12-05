import { defineRouteConfig } from "@medusajs/admin-sdk"
import { BuildingStorefront } from "@medusajs/icons"
import { Button, Container, Heading, Input, Text, Textarea } from "@medusajs/ui"
import { useMutation, useQuery } from "@tanstack/react-query"
import { useState, type FormEvent, type ReactNode } from "react"
import type { SiteSettings } from "../../../modules/florist-content/schema"
import { adminRequest } from "../../lib/requests"

type Link = { label: string; path: string }
type Response = { settings: SiteSettings; updated_at: string | null }
const networks = ["instagram", "facebook", "tiktok", "pinterest", "youtube", "linkedin"] as const
const select = "min-h-8 w-full border border-ui-border-base bg-ui-bg-field px-2"

const Section = ({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) => (
  <fieldset className="space-y-3 border border-ui-border-base p-4">
    <legend className="px-2 font-medium">{title}</legend>
    {hint && <Text size="small" className="text-ui-fg-subtle">{hint}</Text>}
    {children}
  </fieldset>
)

function ListEditor<T>({ items, max, create, render, change, addLabel }: {
  items: T[]
  max: number
  create: () => T
  render: (item: T, update: (item: T) => void) => ReactNode
  change: (items: T[]) => void
  addLabel: string
}) {
  return (
    <div className="space-y-2">
      {items.map((item, index) => (
        <div key={index} className="grid items-end gap-2 sm:grid-cols-[1fr_auto]">
          <div>{render(item, (value) => change(items.map((current, i) => i === index ? value : current)))}</div>
          <Button type="button" size="small" variant="secondary" onClick={() => change(items.filter((_, i) => i !== index))}>Remove</Button>
        </div>
      ))}
      <Button type="button" size="small" variant="secondary" disabled={items.length >= max}
        onClick={() => change([...items, create()])}>{addLabel}</Button>
    </div>
  )
}

const LinkFields = ({ link, change }: { link: Link; change: (link: Link) => void }) => (
  <div className="grid gap-2 sm:grid-cols-2">
    <label className="grid gap-1">Label<Input value={link.label} required maxLength={60}
      onChange={(event) => change({ ...link, label: event.target.value })} /></label>
    <label className="grid gap-1">Path<Input value={link.path} required maxLength={240} placeholder="/store"
      onChange={(event) => change({ ...link, path: event.target.value })} /></label>
  </div>
)

const SettingsForm = ({ initial, updatedAt, saved }: { initial: SiteSettings; updatedAt: string | null; saved: () => void }) => {
  const [settings, setSettings] = useState(initial)
  const save = useMutation({
    mutationFn: () => adminRequest<Response>("/admin/florist/settings", { expected: updatedAt, settings: clean(settings) }),
    onSuccess: saved,
  })
  const set = <K extends keyof SiteSettings>(key: K, value: SiteSettings[K]) => setSettings({ ...settings, [key]: value })
  const submit = (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); save.mutate() }
  const announcement = settings.announcement
  const contact = settings.contact

  return (
    <form className="space-y-5" onSubmit={submit}>
      <Section title="Announcement bar" hint="Shown above the header on every page.">
        <label className="flex items-center gap-2"><input type="checkbox" checked={announcement.enabled}
          onChange={(event) => set("announcement", { ...announcement, enabled: event.target.checked })} /> Show announcement</label>
        <label className="grid gap-1">Text<Input value={announcement.text} maxLength={180} required={announcement.enabled}
          onChange={(event) => set("announcement", { ...announcement, text: event.target.value })} /></label>
        <div className="grid gap-2 sm:grid-cols-2">
          <label className="grid gap-1">Link label (optional)<Input value={announcement.link?.label ?? ""} maxLength={60}
            onChange={(event) => set("announcement", { ...announcement, link: { label: event.target.value, path: announcement.link?.path ?? "" } })} /></label>
          <label className="grid gap-1">Link path<Input value={announcement.link?.path ?? ""} maxLength={240} placeholder="/delivery"
            onChange={(event) => set("announcement", { ...announcement, link: { label: announcement.link?.label ?? "", path: event.target.value } })} /></label>
        </div>
      </Section>

      <Section title="Contact details" hint="Shown in the footer and on the contact page.">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1">Phone<Input value={contact.phone} maxLength={40}
            onChange={(event) => set("contact", { ...contact, phone: event.target.value })} /></label>
          <label className="grid gap-1">Email<Input type="email" value={contact.email} maxLength={120}
            onChange={(event) => set("contact", { ...contact, email: event.target.value })} /></label>
          <label className="grid gap-1 sm:col-span-2">Address<Textarea value={contact.address} rows={2} maxLength={240}
            onChange={(event) => set("contact", { ...contact, address: event.target.value })} /></label>
          <label className="grid gap-1 sm:col-span-2">Map link (https)<Input type="url" value={contact.map_url} maxLength={400}
            onChange={(event) => set("contact", { ...contact, map_url: event.target.value })} /></label>
        </div>
      </Section>

      <Section title="Opening hours">
        <ListEditor items={settings.hours} max={10} addLabel="Add hours" create={() => ({ label: "", value: "" })}
          change={(hours) => set("hours", hours)}
          render={(item, update) => (
            <div className="grid gap-2 sm:grid-cols-2">
              <label className="grid gap-1">Days<Input value={item.label} required maxLength={40} placeholder="Monday to Friday"
                onChange={(event) => update({ ...item, label: event.target.value })} /></label>
              <label className="grid gap-1">Hours<Input value={item.value} required maxLength={80} placeholder="8am to 6pm"
                onChange={(event) => update({ ...item, value: event.target.value })} /></label>
            </div>
          )} />
      </Section>

      <Section title="Social links">
        <ListEditor items={settings.social} max={8} addLabel="Add social link" create={() => ({ network: "instagram" as const, url: "" })}
          change={(social) => set("social", social)}
          render={(item, update) => (
            <div className="grid gap-2 sm:grid-cols-[12rem_1fr]">
              <label className="grid gap-1">Network<select className={select} value={item.network}
                onChange={(event) => update({ ...item, network: event.target.value as typeof item.network })}>
                {networks.map((network) => <option key={network} value={network}>{network}</option>)}
              </select></label>
              <label className="grid gap-1">Profile URL (https)<Input type="url" value={item.url} required maxLength={400}
                onChange={(event) => update({ ...item, url: event.target.value })} /></label>
            </div>
          )} />
      </Section>

      <Section title="Header menu" hint="Extra links shown in the main menu after the shop categories. Paths leave out the country, for example /weddings.">
        <ListEditor items={settings.header_links} max={8} addLabel="Add menu link" create={() => ({ label: "", path: "" })}
          change={(links) => set("header_links", links)}
          render={(item, update) => <LinkFields link={item} change={update} />} />
      </Section>

      <Section title="Footer columns">
        <ListEditor items={settings.footer_columns} max={4} addLabel="Add column"
          create={() => ({ title: "", links: [{ label: "", path: "" }] })}
          change={(columns) => set("footer_columns", columns)}
          render={(column, update) => (
            <div className="space-y-2 border-l-2 border-ui-border-base pl-3">
              <label className="grid gap-1">Column heading<Input value={column.title} required maxLength={40}
                onChange={(event) => update({ ...column, title: event.target.value })} /></label>
              <ListEditor items={column.links} max={10} addLabel="Add link" create={() => ({ label: "", path: "" })}
                change={(links) => update({ ...column, links })}
                render={(link, change) => <LinkFields link={link} change={change} />} />
            </div>
          )} />
        <label className="grid gap-1">Footer note<Textarea value={settings.footer_note} rows={2} maxLength={300}
          onChange={(event) => set("footer_note", event.target.value)} /></label>
      </Section>

      <div className="flex items-center gap-3">
        <Button type="submit" isLoading={save.isPending}>Save settings</Button>
        {save.error && <Text role="alert">{save.error.message}</Text>}
        {save.isSuccess && <Text role="status">Saved. The storefront updates within a minute.</Text>}
      </div>
    </form>
  )
}

/** Drops an announcement link with no label or path so optional fields stay optional. */
function clean(settings: SiteSettings): SiteSettings {
  const link = settings.announcement.link
  return {
    ...settings,
    announcement: { ...settings.announcement, link: link?.label || link?.path ? link : undefined },
  }
}

const FloristSettings = () => {
  const settings = useQuery({
    queryKey: ["florist-settings"],
    queryFn: () => adminRequest<Response>("/admin/florist/settings"),
    retry: false,
  })
  return (
    <Container className="space-y-5">
      <Heading level="h1">Site settings</Heading>
      <Text size="small">Announcement bar, contact details, opening hours, social links and menus for the storefront.</Text>
      {settings.error && <Text role="alert">{settings.error.message}</Text>}
      {settings.isPending && <Text role="status">Loading settings…</Text>}
      {settings.data && <SettingsForm key={settings.data.updated_at ?? "new"} initial={settings.data.settings}
        updatedAt={settings.data.updated_at} saved={() => { void settings.refetch() }} />}
    </Container>
  )
}

export const config = defineRouteConfig({ label: "Site settings", icon: BuildingStorefront })
export default FloristSettings
