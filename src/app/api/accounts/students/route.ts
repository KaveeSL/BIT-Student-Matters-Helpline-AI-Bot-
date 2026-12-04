import { NextResponse } from "next/server"
import { createStudent } from "@/lib/accounts"
import { apiError } from "@/lib/api-error"
import { requireAdmin } from "@/lib/session"

export async function POST(request: Request) {
  try {
    await requireAdmin()
    const body = (await request.json()) as { indexNo?: string; email?: string; nic?: string; password?: string }
    const account = await createStudent({
      indexNo: body.indexNo ?? "",
      email: body.email ?? "",
      nic: body.nic ?? "",
      password: body.password ?? "",
    })
    return NextResponse.json({ account })
  } catch (error) {
    return apiError(error)
  }
}
