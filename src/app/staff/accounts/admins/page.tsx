import { redirect } from "next/navigation"

export default function AdminAccountsPage() {
  redirect("/staff/accounts?tab=admin")
}
