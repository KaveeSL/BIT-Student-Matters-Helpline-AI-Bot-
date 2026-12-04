import { NextResponse } from "next/server"
import { resetAccountPassword } from "@/lib/accounts"
import { apiError } from "@/lib/api-error"
import { requireAdmin } from "@/lib/session"

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin()
    const { id } = await context.params
    const account = await resetAccountPassword(Number(id))
    return NextResponse.json({ account })
  } catch (error) {
    return apiError(error)
  }
}
