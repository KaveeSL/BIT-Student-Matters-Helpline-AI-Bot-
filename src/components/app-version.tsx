import { version } from "../../package.json"
import { cn } from "cn"

export function AppVersion({ className }: { className?: string }) {
  return <span className={cn("text-[11px] font-medium text-muted-foreground", className)}>v{version}</span>
}
