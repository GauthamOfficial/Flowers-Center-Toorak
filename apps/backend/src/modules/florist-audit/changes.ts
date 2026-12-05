type Value = unknown
export type AuditChanges = Record<string, { before: Value; after: Value }>

const ignored = new Set(["created_at", "updated_at", "deleted_at", "updated_by", "raw_amount"])
const comparable = (value: Value) => JSON.stringify(value instanceof Date ? value.toISOString() : value ?? null)

// Field-level difference between two records, skipping bookkeeping columns.
export function auditChanges(
  before: Record<string, Value> | null | undefined,
  after: Record<string, Value> | null | undefined
): AuditChanges | null {
  const keys = new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})])
  const changes: AuditChanges = {}
  for (const key of keys) {
    if (ignored.has(key)) continue
    const previous = before?.[key] ?? null
    const next = after?.[key] ?? null
    if (comparable(previous) !== comparable(next)) {
      changes[key] = { before: previous, after: next }
    }
  }
  return Object.keys(changes).length ? changes : null
}
