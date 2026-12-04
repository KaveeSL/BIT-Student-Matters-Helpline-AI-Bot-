import { NextResponse } from "next/server"
import { accountSummary, listAccounts } from "@/lib/accounts"
import { apiError } from "@/lib/api-error"
import { requireAdmin } from "@/lib/session"

export async function GET(request: Request) {
  try {
    await requireAdmin()
    const url = new URL(request.url)
    if (url.searchParams.get("summary") === "1") {
      return NextResponse.json(await accountSummary())
    }
    const role = url.searchParams.get("role") ?? undefined
    const q = url.searchParams.get("q") ?? undefined
    const resetOnly = url.searchParams.get("reset") === "1"
    const accounts = await listAccounts({ role, q, resetOnly })
    return NextResponse.json({ accounts })
  } catch (error) {
    return apiError(error)
  }
}
