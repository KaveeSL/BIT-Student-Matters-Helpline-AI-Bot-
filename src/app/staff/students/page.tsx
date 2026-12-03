import { StaffShell } from "@/components/staff-shell"
import { StaffStudents } from "@/components/staff-students"

export default function StudentsPage() {
  return (
    <StaffShell title="Students">
      <StaffStudents />
    </StaffShell>
  )
}
