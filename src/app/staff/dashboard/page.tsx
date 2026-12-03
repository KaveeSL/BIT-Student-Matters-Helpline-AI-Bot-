import { StaffDashboard } from "@/components/staff-dashboard"
import { StaffShell } from "@/components/staff-shell"

export default function DashboardPage() {
  return (
    <StaffShell title="Dashboard">
      <StaffDashboard />
    </StaffShell>
  )
}
