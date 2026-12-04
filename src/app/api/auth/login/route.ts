import { NextResponse } from "next/server"
import { loginAccount } from "@/lib/accounts"
import { apiError } from "@/lib/api-error"
import { signSession } from "@/lib/passwords"
import { sessionCookie } from "@/lib/session"

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { username?: string; password?: string }
    const account = await loginAccount(body.username ?? "", body.password ?? "")
    const response = NextResponse.json({ account })
    const cookie = sessionCookie(signSession(account.id, account.role))
    response.cookies.set(cookie.name, cookie.value, cookie.options)
    return response
  } catch (error) {
    return apiError(error)
  }
}
