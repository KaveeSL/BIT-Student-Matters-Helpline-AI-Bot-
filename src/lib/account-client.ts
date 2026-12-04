export type LoginAccount = {
  id: number
  role: "student" | "admin"
  username: string
  email: string
  name: string
  indexNo: string | null
  nic: string | null
  mustSetName: boolean
  resetRequested: boolean
}

export async function readError(response: Response) {
  const body = (await response.json().catch(() => null)) as { error?: string } | null
  return body?.error || "That could not be completed."
}

export async function logoutAccount() {
  await fetch("/api/auth/logout", { method: "POST" })
}
