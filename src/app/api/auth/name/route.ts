import { NextResponse } from "next/server"
import { setStudentName } from "@/lib/accounts"
import { apiError } from "@/lib/api-error"
import { requireUser } from "@/lib/session"

export async function POST(request: Request) {
  try {
    const account = await requireUser()
    if (account.role !== "student") {
      return NextResponse.json({ error: "Only a student sets this name." }, { status: 403 })
    }
    const body = (await request.json()) as { name?: string }
    const name = await setStudentName(account.id, body.name ?? "")
    return NextResponse.json({ name })
  } catch (error) {
    return apiError(error)
  }
}
