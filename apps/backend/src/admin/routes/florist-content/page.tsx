import { defineRouteConfig } from "@medusajs/admin-sdk"
import { PencilSquare } from "@medusajs/icons"
import { Button, Container, Heading, Input, Text, Textarea } from "@medusajs/ui"
import { useMutation, useQuery } from "@tanstack/react-query"
import { useState, type FormEvent } from "react"
import type { ContentDocument, ContentMutation } from "../../../modules/florist-content/schema"
import { ImagePicker } from "../../components/media-library"
import { adminRequest } from "../../lib/requests"

type Block = ContentDocument["blocks"][number]
type Revision = { id: string; document: ContentDocument; created_at: string }
type ContentResponse = { page: { draft_id: string | null; published_id: string | null } | null; revisions: Revision[] }
const field = "min-h-8 w-full border border-ui-border-base bg-ui-bg-field px-2"

type Link = { label: string; path: string }
type Image = { url: string; alt: string }
const blockTypes: Block["type"][] = ["hero", "text", "products", "tiles", "cards", "links", "announcement"]
const blockNames: Record<Block["type"], string> = {
  hero: "Hero banner", text: "Text and image", products: "Featured products", tiles: "Image tiles",
  cards: "Service cards", links: "Link list", announcement: "Announcement",
}
const emptyLink = (): Link => ({ label: "", path: "" })

const emptyBlock = (type: Block["type"]): Block => {
  switch (type) {
  case "links":
    return { type, title: "", links: [emptyLink()] }
  case "announcement":
    return { type, body: "" }
  case "products":
    return { type, title: "", limit: 4, collection_handle: "" }
  case "tiles":
    return { type, title: "", tiles: [{ title: "", image: { url: "", alt: "" }, link: emptyLink() }] }
  case "cards":
    return { type, title: "", cards: [{ title: "", body: "" }] }
  default:
    return { type, title: "", body: "" }
  }
}

const LinkInputs = ({ link, change, required = false }: { link?: Link; change: (link: Link) => void; required?: boolean }) => (
  <>
    <label>Link label{required ? "" : " (optional)"}<Input value={link?.label ?? ""} required={required} maxLength={60}
      onChange={(event) => change({ label: event.target.value, path: link?.path ?? "" })} /></label>
    <label>Link path<Input value={link?.path ?? ""} required={required} placeholder="/store" maxLength={240}
      onChange={(event) => change({ label: link?.label ?? "", path: event.target.value })} /></label>
  </>
)

type Collection = { id: string; title: string; handle: string }

const ProductFields = ({ block, change }: { block: Extract<Block, { type: "products" }>; change: (block: Block) => void }) => {
  const collections = useQuery({
    queryKey: ["florist-collections"],
    queryFn: () => adminRequest<{ collections: Collection[] }>("/admin/collections?fields=id,title,handle&limit=200"),
  })
  const byProducts = block.product_handles !== undefined
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <label>Heading<Input value={block.title} required maxLength={120} onChange={(event) => change({ ...block, title: event.target.value })} /></label>
      <label>Number of products<Input type="number" min={1} max={12} value={block.limit} required
        onChange={(event) => change({ ...block, limit: Number(event.target.value) })} /></label>
      <label className="sm:col-span-2">Introduction (optional)<Textarea value={block.body ?? ""} rows={2} maxLength={400}
        onChange={(event) => change({ ...block, body: event.target.value || undefined })} /></label>
      <label>Show products from<select className={field} value={byProducts ? "products" : "collection"}
        onChange={(event) => change(event.target.value === "products"
          ? { ...block, collection_handle: undefined, product_handles: [] }
          : { ...block, product_handles: undefined, collection_handle: "" })}>
        <option value="collection">A collection</option>
        <option value="products">Chosen products</option>
      </select></label>
      {byProducts ? (
        <label>Product handles, in order<Input value={block.product_handles?.join(", ") ?? ""} required placeholder="classic-red-roses, peony-posy"
          onChange={(event) => change({ ...block, product_handles: event.target.value.split(",").map((handle) => handle.trim()).filter(Boolean) })} /></label>
      ) : (
        <label>Collection<select className={field} value={block.collection_handle ?? ""} required
          onChange={(event) => change({ ...block, collection_handle: event.target.value })}>
          <option value="">Choose a collection</option>
          {collections.data?.collections.map((collection) => <option key={collection.id} value={collection.handle}>{collection.title}</option>)}
        </select></label>
      )}
      <LinkInputs link={block.link} change={(link) => change({ ...block, link })} />
    </div>
  )
}

const BlockFields = ({ block, change }: { block: Block; change: (block: Block) => void }) => {
  if (block.type === "links") {
    return (
      <div className="space-y-3">
        <label>Heading<Input value={block.title} required onChange={(event) => change({ ...block, title: event.target.value })} /></label>
        {block.links.map((link, index) => (
          <div className="grid items-end gap-2 sm:grid-cols-[1fr_1fr_auto]" key={index}>
            <LinkInputs link={link} required change={(value) => change({ ...block, links: block.links.map((item, i) => i === index ? value : item) })} />
            <Button type="button" variant="secondary" disabled={block.links.length < 2}
              onClick={() => change({ ...block, links: block.links.filter((_, i) => i !== index) })}>Remove link</Button>
          </div>
        ))}
        <Button type="button" variant="secondary" disabled={block.links.length >= 12}
          onClick={() => change({ ...block, links: [...block.links, emptyLink()] })}>Add link</Button>
      </div>
    )
  }
  if (block.type === "products") {
    return <ProductFields block={block} change={change} />
  }
  if (block.type === "tiles") {
    const update = (index: number, tile: (typeof block.tiles)[number]) =>
      change({ ...block, tiles: block.tiles.map((item, i) => i === index ? tile : item) })
    return (
      <div className="space-y-3">
        <label>Heading<Input value={block.title} required maxLength={120} onChange={(event) => change({ ...block, title: event.target.value })} /></label>
        {block.tiles.map((tile, index) => (
          <div key={index} className="grid gap-2 border-l-2 border-ui-border-base pl-3 sm:grid-cols-2">
            <label>Tile title<Input value={tile.title} required maxLength={60} onChange={(event) => update(index, { ...tile, title: event.target.value })} /></label>
            <span />
            <LinkInputs link={tile.link} required change={(link) => update(index, { ...tile, link })} />
            <ImagePicker required label="Tile image" value={tile.image}
              onChange={(image) => update(index, { ...tile, image: image ?? { url: "", alt: "" } })} />
            <Button type="button" size="small" variant="secondary" disabled={block.tiles.length < 2}
              onClick={() => change({ ...block, tiles: block.tiles.filter((_, i) => i !== index) })}>Remove tile</Button>
          </div>
        ))}
        <Button type="button" variant="secondary" disabled={block.tiles.length >= 8}
          onClick={() => change({ ...block, tiles: [...block.tiles, { title: "", image: { url: "", alt: "" }, link: emptyLink() }] })}>Add tile</Button>
      </div>
    )
  }
  if (block.type === "cards") {
    const update = (index: number, card: (typeof block.cards)[number]) =>
      change({ ...block, cards: block.cards.map((item, i) => i === index ? card : item) })
    return (
      <div className="space-y-3">
        <label>Heading<Input value={block.title} required maxLength={120} onChange={(event) => change({ ...block, title: event.target.value })} /></label>
        {block.cards.map((card, index) => (
          <div key={index} className="grid gap-2 border-l-2 border-ui-border-base pl-3 sm:grid-cols-2">
            <label className="sm:col-span-2">Card title<Input value={card.title} required maxLength={80} onChange={(event) => update(index, { ...card, title: event.target.value })} /></label>
            <label className="sm:col-span-2">Text<Textarea value={card.body} required rows={2} maxLength={400} onChange={(event) => update(index, { ...card, body: event.target.value })} /></label>
            <LinkInputs link={card.link} change={(link) => update(index, { ...card, link })} />
            <ImagePicker value={card.image} onChange={(image) => update(index, { ...card, image })} />
            <Button type="button" size="small" variant="secondary" disabled={block.cards.length < 2}
              onClick={() => change({ ...block, cards: block.cards.filter((_, i) => i !== index) })}>Remove card</Button>
          </div>
        ))}
        <Button type="button" variant="secondary" disabled={block.cards.length >= 6}
          onClick={() => change({ ...block, cards: [...block.cards, { title: "", body: "" }] })}>Add card</Button>
      </div>
    )
  }

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {block.type !== "announcement" && <label>Heading<Input value={block.title} required
        onChange={(event) => change({ ...block, title: event.target.value })} /></label>}
      <label className="sm:col-span-2">Text<Textarea value={block.body ?? ""} rows={3} required={block.type !== "hero"}
        onChange={(event) => {
          const value = event.target.value
          change(block.type === "hero" ? { ...block, body: value || undefined } : { ...block, body: value })
        }} /></label>
      <LinkInputs link={block.link} change={(link) => change({ ...block, link })} />
      {block.type !== "announcement" && <ImagePicker value={block.image} onChange={(image) => change({ ...block, image })} />}
    </div>
  )
}

const optionalLink = (link?: Link) => link?.label || link?.path ? link : undefined
const optionalImage = (image?: Image) => image?.url ? image : undefined

/** Removes optional links and images that were left empty, so the server only sees complete values. */
const tidy = (block: Block): Block => {
  switch (block.type) {
  case "links":
  case "tiles":
    return block
  case "announcement":
    return { ...block, link: optionalLink(block.link) }
  case "products":
    return { ...block, link: optionalLink(block.link), body: block.body || undefined }
  case "cards":
    return { ...block, cards: block.cards.map((card) => ({ ...card, link: optionalLink(card.link), image: optionalImage(card.image) })) }
  default:
    return { ...block, link: optionalLink(block.link), image: optionalImage(block.image) }
  }
}

const ContentEditor = ({ handle, response, refresh }: { handle: string; response: ContentResponse; refresh: () => void }) => {
  const draft = response.revisions.find(({ id }) => id === response.page?.draft_id)
  const [doc, setDoc] = useState<ContentDocument>(draft?.document ?? {
    title: "", description: "", kind: handle === "home" ? "home" : "page", indexable: true,
    blocks: [emptyBlock(handle === "home" ? "hero" : "text")],
  })
  const [type, setType] = useState<Block["type"]>("text")
  const [revision, setRevision] = useState(response.page?.draft_id ?? "")
  const [preview, setPreview] = useState(false)
  const mutation = useMutation({
    mutationFn: (input: ContentMutation) => adminRequest(`/admin/florist/content/${handle}`, input),
    onSuccess: refresh,
  })

  const move = (index: number, offset: number) => {
    setDoc((previous) => {
      const blocks = [...previous.blocks]
      const [block] = blocks.splice(index, 1)
      blocks.splice(index + offset, 0, block)
      return { ...previous, blocks }
    })
  }
  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const blocks = doc.blocks.map(tidy)
    mutation.mutate({ action: "save", expected: draft?.id ?? null, document: { ...doc, blocks } })
  }
  const updateBlock = (index: number, block: Block) =>
    setDoc((previous) => ({ ...previous, blocks: previous.blocks.map((item, i) => i === index ? block : item) }))

  return (
    <div className="space-y-6">
      <form className="space-y-4" onSubmit={save}>
        <div className="grid gap-3 sm:grid-cols-2">
          <label>Title<Input value={doc.title} onChange={(event) => setDoc({ ...doc, title: event.target.value })} required /></label>
          <label>Page type<select className={field} value={doc.kind} disabled={handle === "home"}
            onChange={(event) => setDoc({ ...doc, kind: event.target.value as ContentDocument["kind"] })}>
            {handle === "home" ? <option value="home">Home</option> :
              ["page", "service", "article", "policy"].map((kind) => <option key={kind} value={kind}>{kind}</option>)}
          </select></label>
          <label>Search description<Input value={doc.description} maxLength={220}
            onChange={(event) => setDoc({ ...doc, description: event.target.value })} /></label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={doc.indexable}
            onChange={(event) => setDoc({ ...doc, indexable: event.target.checked })} /> Allow search indexing</label>
        </div>
        {doc.blocks.map((block, index) => (
          <fieldset className="space-y-3 border border-ui-border-base p-4" key={index}>
            <legend className="px-2">{blockNames[block.type]}</legend>
            <BlockFields block={block} change={(value) => updateBlock(index, value)} />
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="secondary" size="small" disabled={index === 0} onClick={() => move(index, -1)}>Move up</Button>
              <Button type="button" variant="secondary" size="small" disabled={index === doc.blocks.length - 1} onClick={() => move(index, 1)}>Move down</Button>
              <Button type="button" variant="secondary" size="small" disabled={doc.blocks.length === 1}
                onClick={() => setDoc({ ...doc, blocks: doc.blocks.filter((_, i) => i !== index) })}>Remove</Button>
            </div>
          </fieldset>
        ))}
        <div className="flex flex-wrap items-center gap-3">
          <select className="min-h-8 border border-ui-border-base px-2" aria-label="New block type" value={type}
            onChange={(event) => setType(event.target.value as Block["type"])}>
            {blockTypes.map((kind) => <option value={kind} key={kind}>{blockNames[kind]}</option>)}
          </select>
          <Button type="button" variant="secondary" disabled={doc.blocks.length >= 20}
            onClick={() => setDoc({ ...doc, blocks: [...doc.blocks, emptyBlock(type)] })}>Add block</Button>
          <Button type="button" variant="secondary" onClick={() => setPreview(!preview)}>{preview ? "Close preview" : "Preview"}</Button>
          <Button type="submit" isLoading={mutation.isPending}>Save draft</Button>
        </div>
      </form>
      {preview && (
        <section className="space-y-3 border border-ui-border-base p-4" aria-label="Draft preview">
          <Heading level="h2">{doc.title}</Heading>
          <Text>{doc.description}</Text>
          {doc.blocks.map((block, index) => (
            <div key={index}>
              {"title" in block && <Heading level="h3">{block.title}</Heading>}
              {"body" in block && <Text className="whitespace-pre-line">{block.body}</Text>}
              {"image" in block && block.image?.url && <img src={block.image.url} alt={block.image.alt} className="mt-2 max-h-48" />}
              {block.type === "products" && <Text>{block.limit} products from {block.collection_handle || block.product_handles?.join(", ")}</Text>}
              {block.type === "tiles" && <ul className="grid grid-cols-4 gap-2">{block.tiles.map((tile, i) => <li key={i}>
                {tile.image.url && <img src={tile.image.url} alt={tile.image.alt} className="aspect-square object-cover" />}{tile.title}</li>)}</ul>}
              {block.type === "cards" && <ul>{block.cards.map((card, i) => <li key={i}><strong>{card.title}</strong> — {card.body}</li>)}</ul>}
              {block.type === "links" && <ul>{block.links.map((link, i) => <li key={i}>{link.label}</li>)}</ul>}
            </div>
          ))}
        </section>
      )}
      {response.revisions.length > 0 && (
        <section className="space-y-2 border-t border-ui-border-base pt-5">
          <Heading level="h2">Publication history</Heading>
          <p>Choose a revision to publish or restore.</p>
          <label>Saved revision<select className={field} value={revision} onChange={(event) => setRevision(event.target.value)}>
            {response.revisions.map((item) => <option key={item.id} value={item.id}>
              {new Date(item.created_at).toLocaleString("en-AU")} · {item.document.title}{item.id === response.page?.published_id ? " (published)" : ""}
            </option>)}
          </select></label>
          <div className="flex gap-2">
            <Button disabled={!revision || mutation.isPending} onClick={() => mutation.mutate({ action: "publish", revision })}>Publish revision</Button>
            <Button variant="secondary" disabled={!response.page?.published_id || mutation.isPending}
              onClick={() => mutation.mutate({ action: "unpublish" })}>Unpublish</Button>
          </div>
        </section>
      )}
      {mutation.error && <Text role="alert">{mutation.error.message}</Text>}
      {mutation.isSuccess && <Text role="status">Saved.</Text>}
    </div>
  )
}

const FloristContent = () => {
  const [handle, setHandle] = useState("home")
  const [active, setActive] = useState("home")
  const content = useQuery({
    queryKey: ["florist-content", active],
    queryFn: () => adminRequest<ContentResponse>(`/admin/florist/content/${active}`),
    retry: false,
  })
  return (
    <Container className="space-y-5">
      <Heading level="h1">Storefront content</Heading>
      <form className="flex items-end gap-3" onSubmit={(event) => { event.preventDefault(); setActive(handle) }}>
        <label>Page handle<Input value={handle} onChange={(event) => setHandle(event.target.value)}
          required pattern="[a-z0-9]+(?:-[a-z0-9]+)*" /></label>
        <Button type="submit" variant="secondary">Open page</Button>
      </form>
      {content.error && <Text role="alert">{content.error.message}</Text>}
      {content.isPending && <Text role="status">Loading page…</Text>}
      {content.data && <ContentEditor key={`${active}:${content.data.page?.draft_id}`} handle={active}
        response={content.data} refresh={() => { void content.refetch() }} />}
    </Container>
  )
}

export const config = defineRouteConfig({ label: "Storefront content", icon: PencilSquare })
export default FloristContent
