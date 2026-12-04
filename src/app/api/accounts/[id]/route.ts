import { NextResponse } from "next/server"
import { deleteAccount } from "@/lib/accounts"
import { apiError } from "@/lib/api-error"
import { requireAdmin } from "@/lib/session"

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireAdmin()
    const { id } = await context.params
    const account = await deleteAccount(Number(id), admin.id)
    return NextResponse.json({ account })
  } catch (error) {
    return apiError(error)
  }
}
