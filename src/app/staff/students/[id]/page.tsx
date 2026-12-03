import { StaffShell } from "@/components/staff-shell"
import { StaffStudentDetail } from "@/components/staff-student"

export default function StudentDetailPage() {
  return (
    <StaffShell title="Student record">
      <StaffStudentDetail />
    </StaffShell>
  )
}
