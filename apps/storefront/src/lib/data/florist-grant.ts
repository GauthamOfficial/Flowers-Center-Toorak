import "server-only"
import { createHmac } from "node:crypto"
import { cookies } from "next/headers"

const cartCookie = "_florist_cart_grant"
const orderCookie = "_florist_order_grant"

async function setGrant(key: string, id: string) {
  const secret = process.env.FLORIST_CHECKOUT_SECRET
  if (!secret || secret.length < 32) {
    return
  }
  const age = 7 * 24 * 60 * 60
  const expiry = Math.floor(Date.now() / 1000) + age
  const signature = createHmac("sha256", secret).update(`${id}.${expiry}`).digest("hex")
  const cookieJar = await cookies()
  cookieJar.set(key, `${id}.${expiry}.${signature}`, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production",
    maxAge: age, path: "/",
  })
}

export const setFloristCartGrant = (id: string) => setGrant(cartCookie, id)
export const setFloristOrderGrant = (id: string) => setGrant(orderCookie, id)

async function readGrant(key: string, expected?: string) {
  const raw = (await cookies()).get(key)?.value
  const [id, expiry, signature] = (raw ?? "").split(".")
  return id && expiry && signature && (!expected || id === expected)
    ? `${expiry}.${signature}`
    : undefined
}

export async function getFloristCartHeaders(): Promise<Record<string, string>> {
  const value = await readGrant(cartCookie)
  return value ? { "x-florist-cart-grant": value } : {}
}

export async function getFloristOrderHeaders(id: string): Promise<Record<string, string>> {
  const value = await readGrant(orderCookie, id)
  return value ? { "x-florist-order-grant": value } : {}
}
