import { Bell } from "lucide-react"

export function WaitingBell({
  count,
  tone = "amber",
}: {
  count?: number
  tone?: "amber" | "sky" | "light"
}) {
  const sky = tone === "sky"
  return (
    <span
      className={
        count == null
          ? "inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-amber-400 text-amber-950"
          : sky
            ? "inline-flex h-5 min-w-5 shrink-0 items-center justify-center gap-1 rounded-full bg-sky-600 px-1.5 text-white"
            : tone === "light"
              ? "inline-flex h-5 min-w-5 shrink-0 items-center justify-center gap-1 rounded-full bg-white px-1.5 text-sky-700"
            : "inline-flex h-5 min-w-5 shrink-0 items-center justify-center gap-1 rounded-full bg-amber-400 px-1.5 text-amber-950"
      }
      title={tone === "amber" ? "Waiting for a staff reply" : "Password reset requests"}
      aria-label={
        tone === "amber"
          ? count == null
            ? "Waiting for a staff reply"
            : `${count} waiting for a staff reply`
          : `${count} password reset ${count === 1 ? "request" : "requests"}`
      }
    >
      <Bell className="waiting-bell size-3" strokeWidth={2.4} />
      {count != null && <span className="text-[11px] font-medium tabular-nums leading-none">{count}</span>}
    </span>
  )
}
