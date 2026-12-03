import { Bell } from "lucide-react"

export function WaitingBell() {
  return (
    <span
      className="inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-amber-400 text-amber-950"
      title="Waiting for a staff reply"
      aria-label="Waiting for a staff reply"
    >
      <Bell className="waiting-bell size-3" strokeWidth={2.4} />
    </span>
  )
}
