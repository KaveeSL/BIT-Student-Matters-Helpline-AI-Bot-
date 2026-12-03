"use client"

import Link from "next/link"
import { useMemo, useState } from "react"
import {
  ChevronDown,
  CircleHelp,
  Inbox,
  MessageSquare,
  Search,
  Users,
  UserRound,
  type LucideIcon,
} from "lucide-react"
import { WaitingBell } from "@/components/waiting-bell"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { matchesLookup } from "@/lib/format"
import { useHelpline } from "@/lib/helpline-store"

type StatusFilter = "all" | "waiting" | "asked" | "quiet"

const PAGE = 50

const statusFilters: { id: StatusFilter; label: string; icon: LucideIcon }[] = [
  { id: "all", label: "All", icon: Users },
  { id: "waiting", label: "Waiting", icon: Inbox },
  { id: "asked", label: "Asked a question", icon: MessageSquare },
  { id: "quiet", label: "No questions", icon: CircleHelp },
]

export function StaffStudents() {
  const { students, conversations } = useHelpline()
  const [query, setQuery] = useState("")
  const [status, setStatus] = useState<StatusFilter>("all")
  const [batch, setBatch] = useState("all")
  const [shown, setShown] = useState(PAGE)

  const stats = useMemo(() => {
    const map = new Map<string, { questions: number; waiting: boolean }>()
    for (const conversation of conversations) {
      const current = map.get(conversation.studentId) ?? { questions: 0, waiting: false }
      current.questions += conversation.messages.filter((message) => message.role === "student").length
      if (conversation.status === "waiting") current.waiting = true
      map.set(conversation.studentId, current)
    }
    return map
  }, [conversations])

  const batches = useMemo(
    () => [...new Set(students.map((student) => student.batch))].filter(Boolean).sort(),
    [students]
  )

  const filtered = useMemo(() => {
    return students.filter((student) => {
      const info = stats.get(student.id) ?? { questions: 0, waiting: false }
      if (batch !== "all" && student.batch !== batch) return false
      if (status === "waiting" && !info.waiting) return false
      if (status === "asked" && info.questions === 0) return false
      if (status === "quiet" && info.questions > 0) return false
      return matchesLookup(
        query,
        `${student.indexNo} ${student.name} ${student.email} ${student.batch}`,
        student.indexNo
      )
    }).sort((a, b) => {
      const aWaiting = stats.get(a.id)?.waiting ? 1 : 0
      const bWaiting = stats.get(b.id)?.waiting ? 1 : 0
      return bWaiting - aWaiting
    })
  }, [batch, query, stats, status, students])

  const visible = filtered.slice(0, shown)

  function resetPage() {
    setShown(PAGE)
  }

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {statusFilters.map((item) => (
            <Button
              key={item.id}
              size="sm"
              variant={status === item.id ? "default" : "outline"}
              onClick={() => {
                setStatus(item.id)
                resetPage()
              }}
            >
              <item.icon />
              {item.label}
            </Button>
          ))}
          <select
            aria-label="Batch"
            value={batch}
            onChange={(event) => {
              setBatch(event.target.value)
              resetPage()
            }}
            className="h-8 rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <option value="all">All batches</option>
            {batches.map((item) => (
              <option key={item} value={item}>
                Batch {item}
              </option>
            ))}
          </select>
        </div>
        <div className="relative ml-auto w-full max-w-xs">
          <Search
            className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            value={query}
            onChange={(event) => {
              setQuery(event.target.value)
              resetPage()
            }}
            placeholder="Index, name, or email"
            aria-label="Search students"
            className="pl-8"
          />
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        {filtered.length} of {students.length} students
      </p>
      <div className="overflow-hidden rounded-xl bg-card ring-1 ring-foreground/10">
        {visible.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-muted-foreground">
            No students match this search.
          </p>
        ) : (
          visible.map((student) => {
            const info = stats.get(student.id) ?? { questions: 0, waiting: false }
            return (
              <Link
                key={student.id}
                href={`/staff/students/${student.id}`}
                className="flex items-center gap-3 border-b px-4 py-3 last:border-b-0 hover:bg-muted"
              >
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                  <UserRound className="size-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="text-sm font-medium">{student.indexNo}</span>
                    {info.waiting && (
                      <WaitingBell />
                    )}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {student.name} · {student.email} · Batch {student.batch}
                  </span>
                </span>
                <span className="shrink-0 text-xs text-muted-foreground">
                  {info.questions} {info.questions === 1 ? "question" : "questions"}
                </span>
              </Link>
            )
          })
        )}
      </div>
      {shown < filtered.length && (
        <Button variant="outline" onClick={() => setShown((count) => count + PAGE)}>
          <ChevronDown />
          Show {Math.min(PAGE, filtered.length - shown)} more
        </Button>
      )}
    </div>
  )
}
