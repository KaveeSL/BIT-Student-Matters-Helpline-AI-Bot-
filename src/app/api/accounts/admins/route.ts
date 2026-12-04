import { NextResponse } from "next/server"
import { createAdmin } from "@/lib/accounts"
import { apiError } from "@/lib/api-error"
import { requireAdmin } from "@/lib/session"

export async function POST(request: Request) {
  try {
    await requireAdmin()
    const body = (await request.json()) as {
      username?: string
      email?: string
      name?: string
      password?: string
    }
    const account = await createAdmin({
      username: body.username ?? "",
      email: body.email ?? "",
      name: body.name ?? "",
      password: body.password ?? "",
    })
    return NextResponse.json({ account })
  } catch (error) {
    return apiError(error)
  }
}
