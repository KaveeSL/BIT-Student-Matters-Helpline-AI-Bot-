import { NextResponse } from "next/server"
import { AccountError } from "@/lib/accounts"
import { databaseError } from "@/lib/db"

export function apiError(error: unknown) {
  if (error instanceof AccountError) {
    return NextResponse.json({ error: error.message }, { status: error.status })
  }
  const status = (error as { status?: number }).status
  if (status === 401 || status === 403) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Not allowed." },
      { status }
    )
  }
  const message = error instanceof Error ? error.message : ""
  if (
    message.includes("ECONNREFUSED") ||
    message.includes("ER_BAD_DB_ERROR") ||
    message.includes("ER_NO_SUCH_TABLE") ||
    message.includes("Access denied")
  ) {
    return NextResponse.json({ error: databaseError(error) }, { status: 503 })
  }
  console.error(error)
  return NextResponse.json({ error: "That could not be saved." }, { status: 500 })
}
