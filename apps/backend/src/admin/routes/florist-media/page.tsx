import { defineRouteConfig } from "@medusajs/admin-sdk"
import { Photo } from "@medusajs/icons"
import { Button, Container, Heading, Input, Text } from "@medusajs/ui"
import { useMutation } from "@tanstack/react-query"
import { useState } from "react"
import { MediaGrid, MediaUpload } from "../../components/media-library"
import { deleteMedia, type MediaAsset } from "../../lib/media"
import { adminRequest } from "../../lib/requests"

const AssetActions = ({ asset, changed }: { asset: MediaAsset; changed: () => void }) => {
  const [alt, setAlt] = useState(asset.alt)
  const [copied, setCopied] = useState(false)
  const save = useMutation({
    mutationFn: () => adminRequest(`/admin/florist/media/${asset.id}`, { alt: alt.trim() }),
    onSuccess: changed,
  })
  const remove = useMutation({ mutationFn: () => deleteMedia(asset.id), onSuccess: changed })
  return (
    <div className="space-y-2">
      <form className="grid gap-1" onSubmit={(event) => { event.preventDefault(); save.mutate() }}>
        <label className="grid gap-1 text-xs">Description
          <Input size="small" value={alt} required maxLength={200} onChange={(event) => setAlt(event.target.value)} />
        </label>
        <Button size="small" variant="secondary" type="submit" disabled={alt.trim() === asset.alt} isLoading={save.isPending}>
          Save description
        </Button>
      </form>
      <div className="flex gap-2">
        <Button size="small" variant="secondary" type="button" onClick={() => {
          void navigator.clipboard.writeText(asset.url).then(() => setCopied(true))
        }}>{copied ? "Copied" : "Copy link"}</Button>
        <Button size="small" variant="danger" type="button" isLoading={remove.isPending} onClick={() => {
          if (window.confirm("Delete this image? It cannot be restored.")) remove.mutate()
        }}>Delete</Button>
      </div>
      {(save.error || remove.error) && <Text size="small" role="alert">{(save.error ?? remove.error)?.message}</Text>}
    </div>
  )
}

const FloristMedia = () => {
  const [refreshKey, setRefreshKey] = useState(0)
  const refresh = () => setRefreshKey((key) => key + 1)
  return (
    <Container className="space-y-5">
      <Heading level="h1">Media library</Heading>
      <Text size="small">
        Images for storefront pages, homepage sections and menus. Product photos are added on each product and are
        converted to WebP the same way. An image that is still used on a page cannot be deleted.
      </Text>
      <MediaUpload onUploaded={refresh} />
      <MediaGrid refreshKey={refreshKey} action={(asset) => <AssetActions key={asset.id} asset={asset} changed={refresh} />} />
    </Container>
  )
}

export const config = defineRouteConfig({ label: "Media library", icon: Photo })
export default FloristMedia
