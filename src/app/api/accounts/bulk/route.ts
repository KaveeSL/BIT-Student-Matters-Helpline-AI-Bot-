import { NextResponse } from "next/server"
import { importStudents } from "@/lib/accounts"
import { apiError } from "@/lib/api-error"
import { requireAdmin } from "@/lib/session"

export async function POST(request: Request) {
  try {
    await requireAdmin()
    const body = (await request.json()) as { csv?: string; commit?: boolean }
    const result = await importStudents(body.csv ?? "", body.commit === true)
    return NextResponse.json(result)
  } catch (error) {
    return apiError(error)
  }
}
