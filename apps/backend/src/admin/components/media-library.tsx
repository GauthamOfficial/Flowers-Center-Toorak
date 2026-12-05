import { Button, Input, Text } from "@medusajs/ui"
import { useMutation, useQuery } from "@tanstack/react-query"
import { useState, type FormEvent } from "react"
import { adminRequest } from "../lib/requests"
import { formatBytes, imageAccept, maxImageMb, uploadImages, type MediaAsset, type MediaPage } from "../lib/media"

const pageSize = 24

/** Upload form: every file is converted to WebP on the server before it is stored. */
export const MediaUpload = ({ onUploaded }: { onUploaded: (media: MediaAsset[]) => void }) => {
  const [files, setFiles] = useState<File[]>([])
  const [alt, setAlt] = useState("")
  const [inputKey, setInputKey] = useState(0)
  const upload = useMutation({
    mutationFn: () => uploadImages(files, alt.trim()),
    onSuccess: (media) => {
      setFiles([])
      setAlt("")
      setInputKey((key) => key + 1)
      onUploaded(media)
    },
  })
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (files.length) upload.mutate()
  }
  return (
    <form className="grid gap-3 border border-ui-border-base p-4" onSubmit={submit}>
      <label className="grid gap-1">Images
        <input key={inputKey} type="file" accept={imageAccept} multiple required
          onChange={(event) => setFiles(Array.from(event.target.files ?? []).slice(0, 20))} />
      </label>
      <label className="grid gap-1">Description for screen readers and search engines
        <Input value={alt} onChange={(event) => setAlt(event.target.value)} required maxLength={200}
          placeholder="Pink peonies and garden roses in a ceramic vase" />
      </label>
      <Text size="small" className="text-ui-fg-subtle">
        JPEG, PNG, WebP, AVIF, HEIC or GIF up to {maxImageMb} MB each, at most 20 at a time. Images are resized to
        2560 px on the longest side, location data is removed and they are saved as WebP.
      </Text>
      <div className="flex items-center gap-3">
        <Button type="submit" isLoading={upload.isPending} disabled={!files.length}>
          Upload {files.length > 1 ? `${files.length} images` : "image"}
        </Button>
        {upload.error && <Text role="alert">{upload.error.message}</Text>}
      </div>
    </form>
  )
}

/** Searchable, paged grid of media assets. */
export const MediaGrid = ({ action, refreshKey }: {
  action: (asset: MediaAsset) => React.ReactNode
  refreshKey?: number
}) => {
  const [search, setSearch] = useState("")
  const [q, setQ] = useState("")
  const [offset, setOffset] = useState(0)
  const list = useQuery({
    queryKey: ["florist-media", q, offset, refreshKey],
    queryFn: () => adminRequest<MediaPage>(
      `/admin/florist/media?limit=${pageSize}&offset=${offset}${q ? `&q=${encodeURIComponent(q)}` : ""}`),
    retry: false,
  })
  return (
    <div className="space-y-3">
      <form className="flex items-end gap-2" onSubmit={(event) => { event.preventDefault(); setOffset(0); setQ(search.trim()) }}>
        <label className="grid flex-1 gap-1">Search images<Input value={search} type="search"
          placeholder="Description or file name" onChange={(event) => setSearch(event.target.value)} /></label>
        <Button type="submit" variant="secondary">Search</Button>
      </form>
      {list.error && <Text role="alert">{list.error.message}</Text>}
      {list.isPending && <Text role="status">Loading images…</Text>}
      {list.data?.count === 0 && <Text>No images yet.</Text>}
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {list.data?.media.map((asset) => (
          <li key={asset.id} className="space-y-2 border border-ui-border-base p-2">
            <img src={asset.url} alt={asset.alt} loading="lazy" className="aspect-square w-full bg-ui-bg-subtle object-cover" />
            <Text size="small" className="line-clamp-2">{asset.alt}</Text>
            <Text size="xsmall" className="text-ui-fg-subtle">{asset.width}×{asset.height} · {formatBytes(asset.size)}</Text>
            {action(asset)}
          </li>
        ))}
      </ul>
      {list.data && list.data.count > pageSize && (
        <div className="flex items-center gap-2">
          <Button size="small" variant="secondary" disabled={offset === 0}
            onClick={() => setOffset(Math.max(0, offset - pageSize))}>Previous</Button>
          <Text size="small">{offset + 1}–{Math.min(offset + pageSize, list.data.count)} of {list.data.count}</Text>
          <Button size="small" variant="secondary" disabled={offset + pageSize >= list.data.count}
            onClick={() => setOffset(offset + pageSize)}>Next</Button>
        </div>
      )}
    </div>
  )
}

type Image = { url: string; alt: string }

/** Image field for content forms: choose from or upload to the media library, then adjust the description. */
export const ImagePicker = ({ value, onChange, label = "Image", required = false }: {
  value?: Image
  onChange: (image: Image | undefined) => void
  label?: string
  required?: boolean
}) => {
  const [open, setOpen] = useState(false)
  const [refreshKey, setRefreshKey] = useState(0)
  const choose = (asset: MediaAsset) => {
    onChange({ url: asset.url, alt: asset.alt })
    setOpen(false)
  }
  return (
    <fieldset className="space-y-2 sm:col-span-2">
      <legend>{label}{required ? "" : " (optional)"}</legend>
      {value?.url ? (
        <div className="flex flex-wrap items-start gap-3">
          <img src={value.url} alt={value.alt} className="h-24 w-24 border border-ui-border-base object-cover" />
          <label className="grid min-w-64 flex-1 gap-1">Image description
            <Input value={value.alt} required maxLength={200} onChange={(event) => onChange({ ...value, alt: event.target.value })} />
          </label>
        </div>
      ) : <Text size="small" className="text-ui-fg-subtle">No image chosen.</Text>}
      <div className="flex gap-2">
        <Button type="button" size="small" variant="secondary" onClick={() => setOpen(!open)}>
          {open ? "Close media library" : value?.url ? "Change image" : "Choose image"}
        </Button>
        {value?.url && !required && <Button type="button" size="small" variant="secondary"
          onClick={() => onChange(undefined)}>Remove image</Button>}
      </div>
      {open && (
        <div className="space-y-4 border border-ui-border-base p-3">
          <MediaUpload onUploaded={(media) => { setRefreshKey((key) => key + 1); if (media[0]) choose(media[0]) }} />
          <MediaGrid refreshKey={refreshKey} action={(asset) => (
            <Button type="button" size="small" variant="secondary" className="w-full" onClick={() => choose(asset)}>Use image</Button>
          )} />
        </div>
      )}
    </fieldset>
  )
}
