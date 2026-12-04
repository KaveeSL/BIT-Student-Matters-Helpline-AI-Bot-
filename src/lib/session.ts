import { cookies } from "next/headers"
import { findPublicById } from "@/lib/accounts"
import { readToken } from "@/lib/passwords"

export const SESSION_COOKIE = "helpline_session"

export async function currentSession() {
  const jar = await cookies()
  const token = readToken(jar.get(SESSION_COOKIE)?.value)
  if (!token) return null
  const account = await findPublicById(token.id)
  if (!account || account.role !== token.role) return null
  return account
}

export async function requireUser() {
  const account = await currentSession()
  if (!account) {
    const error = new Error("Sign in again.") as Error & { status?: number }
    error.status = 401
    throw error
  }
  return account
}

export async function requireAdmin() {
  const account = await requireUser()
  if (account.role !== "admin") {
    const error = new Error("Only an admin can do that.") as Error & { status?: number }
    error.status = 403
    throw error
  }
  return account
}

export function sessionCookie(token: string) {
  return {
    name: SESSION_COOKIE,
    value: token,
    options: {
      httpOnly: true,
      sameSite: "lax" as const,
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 7 * 24 * 60 * 60,
    },
  }
}
