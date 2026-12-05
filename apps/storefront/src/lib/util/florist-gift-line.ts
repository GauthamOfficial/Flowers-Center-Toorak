export function giftRole(metadata?: Record<string, unknown> | null) {
  const role = metadata?.florist_gift_role
  return typeof metadata?.florist_gift_group === "string" && (role === "bouquet" || role === "gift") ? role : null
}
