import { StaffInbox } from "@/components/staff-inbox"
import { StaffShell } from "@/components/staff-shell"

export default function StaffPage() {
  return (
    <StaffShell title="Inbox">
      <StaffInbox />
    </StaffShell>
  )
}
