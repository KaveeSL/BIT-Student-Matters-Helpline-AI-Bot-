"use client"

import { useState } from "react"
import { Clock } from "lucide-react"
import { Button } from "@/components/ui/button"
import { formatWhen } from "@/lib/format"
import type { MessageEdit } from "@/lib/types"
import { cn } from "cn"

export function EditHistory({
  edits,
  current,
  currentAt,
}: {
  edits: MessageEdit[]
  current: string
  currentAt: string
}) {
  const [open, setOpen] = useState(false)
  if (edits.length === 0) return null
  const versions = [
    ...edits.map((edit) => ({ text: edit.text, at: edit.at, current: false })),
    { text: current, at: currentAt, current: true },
  ]

  return (
    <div className="mt-1">
      <Button
        type="button"
        variant="ghost"
        size="icon-xs"
        aria-label={open ? "Hide edit history" : "Edit history"}
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <Clock />
      </Button>
      {open && (
        <div className="mt-1 max-w-xs rounded-lg bg-muted px-2.5 py-1 text-left">
          {versions.map((version, index) => (
            <div
              key={`${version.at}-${index}`}
              className={cn("py-1.5", index > 0 && "border-t border-foreground/10")}
            >
              <p className="text-[10px] text-muted-foreground">
                {formatWhen(version.at)}
                {version.current ? " · current" : ""}
              </p>
              <p className="mt-0.5 whitespace-pre-wrap text-xs">{version.text}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
