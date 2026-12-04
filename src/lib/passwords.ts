import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "crypto"

export function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex")
  const hash = scryptSync(password, salt, 32).toString("hex")
  return `scrypt:${salt}:${hash}`
}

export function verifyPassword(password: string, stored: string) {
  const [scheme, salt, hash] = stored.split(":")
  if (scheme !== "scrypt" || !salt || !hash) return false
  const next = scryptSync(password, salt, 32)
  const current = Buffer.from(hash, "hex")
  if (next.length !== current.length) return false
  return timingSafeEqual(next, current)
}

function secret() {
  return process.env.SESSION_SECRET || "bit-helpline-local-session"
}

export type SessionToken = {
  id: number
  role: "student" | "admin"
  exp: number
}

export function signSession(id: number, role: "student" | "admin") {
  const body = Buffer.from(
    JSON.stringify({ id, role, exp: Date.now() + 7 * 24 * 60 * 60 * 1000 })
  ).toString("base64url")
  const sig = createHmac("sha256", secret()).update(body).digest("base64url")
  return `${body}.${sig}`
}

export function readToken(value: string | undefined | null): SessionToken | null {
  if (!value) return null
  const [body, sig] = value.split(".")
  if (!body || !sig) return null
  const expected = createHmac("sha256", secret()).update(body).digest("base64url")
  const left = Buffer.from(sig)
  const right = Buffer.from(expected)
  if (left.length !== right.length || !timingSafeEqual(left, right)) return null
  try {
    const parsed = JSON.parse(Buffer.from(body, "base64url").toString()) as SessionToken
    if (!parsed.id || !parsed.exp || parsed.exp < Date.now()) return null
    if (parsed.role !== "student" && parsed.role !== "admin") return null
    return parsed
  } catch {
    return null
  }
}
