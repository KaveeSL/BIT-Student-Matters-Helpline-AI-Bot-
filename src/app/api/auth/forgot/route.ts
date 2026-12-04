import { NextResponse } from "next/server"
import { requestPasswordReset } from "@/lib/accounts"
import { apiError } from "@/lib/api-error"
import { currentSession } from "@/lib/session"

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as { username?: string }
    const session = await currentSession()
    await requestPasswordReset(body.username?.trim() || session?.username || "")
    return NextResponse.json({
      ok: true,
      message: "If that account exists, the admins can see the reset request.",
    })
  } catch (error) {
    return apiError(error)
  }
}
