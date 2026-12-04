import { StaffAccounts } from "@/components/staff-accounts"
import { StaffShell } from "@/components/staff-shell"

export default function AccountsPage() {
  return (
    <StaffShell title="Accounts">
      <StaffAccounts />
    </StaffShell>
  )
}
