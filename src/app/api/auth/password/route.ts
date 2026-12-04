import { NextResponse } from "next/server"
import { changeOwnPassword, changePasswordWithUsername } from "@/lib/accounts"
import { apiError } from "@/lib/api-error"
import { currentSession } from "@/lib/session"

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      username?: string
      currentPassword?: string
      nextPassword?: string
    }
    const current = body.currentPassword ?? ""
    const next = body.nextPassword ?? ""
    if (body.username?.trim()) {
      await changePasswordWithUsername(body.username, current, next)
      return NextResponse.json({ ok: true })
    }
    const account = await currentSession()
    if (!account) return NextResponse.json({ error: "Sign in again." }, { status: 401 })
    await changeOwnPassword(account.id, current, next)
    return NextResponse.json({ ok: true })
  } catch (error) {
    return apiError(error)
  }
}
