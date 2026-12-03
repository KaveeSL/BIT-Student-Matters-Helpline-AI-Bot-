"use client"

import {
  BookOpen,
  CircleCheck,
  Headset,
  MessageSquare,
  ThumbsUp,
  Timer,
  Users,
  type LucideIcon,
} from "lucide-react"
import { useHelpline } from "@/lib/helpline-store"
import type { Message } from "@/lib/types"

function percent(part: number, whole: number) {
  if (whole === 0) return "0%"
  return `${Math.round((part / whole) * 100)}%`
}

function dayStamp(date: Date) {
  return date.getFullYear() * 10000 + date.getMonth() * 100 + date.getDate()
}

function LineChart({ points }: { points: { label: string; count: number }[] }) {
  const width = 320
  const height = 96
  const padX = 8
  const padY = 12
  const max = Math.max(1, ...points.map((point) => point.count))
  const step = points.length > 1 ? (width - padX * 2) / (points.length - 1) : 0
  const coords = points.map((point, index) => {
    const x = points.length === 1 ? width / 2 : padX + index * step
    const y = padY + (1 - point.count / max) * (height - padY * 2)
    return { ...point, x, y }
  })
  const line = coords.map((point) => `${point.x},${point.y}`).join(" ")
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="h-24 w-full" role="img" aria-label="Questions asked by day">
      <polyline fill="none" stroke="oklch(0.48 0.16 255)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" points={line} />
      {coords.map((point) => (
        <circle key={point.label} cx={point.x} cy={point.y} r="3" fill="oklch(0.48 0.16 255)" />
      ))}
    </svg>
  )
}

function Ring({ value }: { value: number }) {
  const radius = 14
  const circumference = 2 * Math.PI * radius
  const length = (Math.min(100, Math.max(0, value)) / 100) * circumference
  return (
    <svg viewBox="0 0 36 36" className="size-9 shrink-0 -rotate-90" aria-hidden>
      <circle cx="18" cy="18" r={radius} fill="none" stroke="#e7e5e4" strokeWidth="4" />
      <circle
        cx="18"
        cy="18"
        r={radius}
        fill="none"
        stroke="oklch(0.48 0.16 255)"
        strokeWidth="4"
        strokeLinecap="round"
        strokeDasharray={`${length} ${circumference - length}`}
      />
    </svg>
  )
}

function countThread(messages: Message[]) {
  const ordered = [...messages].sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  const hasStaff = ordered.some((message) => message.role === "staff")
  let questions = 0
  let replied = 0
  let manual = 0
  let contained = 0
  for (let index = 0; index < ordered.length; index += 1) {
    if (ordered[index].role !== "student") continue
    questions += 1
    const later = ordered.slice(index + 1)
    if (later.some((message) => message.role !== "student")) replied += 1
    if (later.some((message) => message.role === "staff")) manual += 1
    if (!hasStaff && later.some((message) => message.role === "assistant")) contained += 1
  }
  return { questions, replied, manual, contained }
}

export function StaffDashboard() {
  const { students, conversations, knowledge, memories } = useHelpline()
  const totals = conversations.reduce(
    (sum, conversation) => {
      const thread = countThread(conversation.messages)
      sum.questions += thread.questions
      sum.replied += thread.replied
      sum.manual += thread.manual
      sum.contained += thread.contained
      sum.botReplies += conversation.messages.filter((message) => message.role === "assistant").length
      sum.staffReplies += conversation.messages.filter((message) => message.role === "staff").length
      sum.helpful += conversation.messages.filter((message) => message.feedback === "up").length
      sum.unhelpful += conversation.messages.filter((message) => message.feedback === "down").length
      return sum
    },
    {
      questions: 0,
      replied: 0,
      manual: 0,
      contained: 0,
      botReplies: 0,
      staffReplies: 0,
      helpful: 0,
      unhelpful: 0,
    }
  )
  const waiting = conversations.filter((conversation) => conversation.status === "waiting").length
  const asked = new Set(
    conversations
      .filter((conversation) => conversation.messages.some((message) => message.role === "student"))
      .map((conversation) => conversation.studentId)
  ).size
  const trained = knowledge.filter((item) => item.trained).length
  const marks = totals.helpful + totals.unhelpful

  const questionsByDay = new Map<number, { label: string; count: number }>()
  for (const conversation of conversations) {
    for (const message of conversation.messages) {
      if (message.role !== "student") continue
      const date = new Date(message.createdAt)
      const stamp = dayStamp(date)
      const current = questionsByDay.get(stamp) ?? {
        label: date.toLocaleDateString("en-LK", { day: "numeric", month: "short" }),
        count: 0,
      }
      current.count += 1
      questionsByDay.set(stamp, current)
    }
  }
  const stamps = [...questionsByDay.keys()].sort((a, b) => a - b)
  const linePoints: { label: string; count: number }[] = []
  if (stamps.length > 0) {
    const first = stamps[0]
    const last = stamps[stamps.length - 1]
    const cursor = new Date(Math.floor(first / 10000), Math.floor((first % 10000) / 100), first % 100)
    const end = dayStamp(new Date(Math.floor(last / 10000), Math.floor((last % 10000) / 100), last % 100))
    while (dayStamp(cursor) <= end) {
      const stamp = dayStamp(cursor)
      linePoints.push(
        questionsByDay.get(stamp) ?? {
          label: cursor.toLocaleDateString("en-LK", { day: "numeric", month: "short" }),
          count: 0,
        }
      )
      cursor.setDate(cursor.getDate() + 1)
    }
  }
  const cards: {
    label: string
    value: string
    detail: string
    icon: LucideIcon
    tone: string
    bar?: number
  }[] = [
    {
      label: "Total students",
      value: String(students.length),
      detail: `${asked} have asked at least one question`,
      icon: Users,
      tone: "bg-primary/10 text-primary",
    },
    {
      label: "Total questions asked",
      value: String(totals.questions),
      detail: `${totals.botReplies} helpline replies · ${totals.staffReplies} staff replies`,
      icon: MessageSquare,
      tone: "bg-sky-100 text-sky-700",
    },
    {
      label: "Reply rate",
      value: percent(totals.replied, totals.questions),
      detail: `${totals.replied} of ${totals.questions} questions received a reply`,
      icon: CircleCheck,
      tone: "bg-emerald-100 text-emerald-700",
      bar: totals.questions === 0 ? 0 : (totals.replied / totals.questions) * 100,
    },
    {
      label: "Manual reply rate",
      value: percent(totals.manual, totals.questions),
      detail: `${totals.manual} questions were answered by staff`,
      icon: Headset,
      tone: "bg-amber-100 text-amber-800",
      bar: totals.questions === 0 ? 0 : (totals.manual / totals.questions) * 100,
    },
    {
      label: "Containment rate",
      value: percent(totals.contained, totals.questions),
      detail: `${totals.contained} questions were finished by the helpline with no staff reply`,
      icon: CircleCheck,
      tone: "bg-primary/10 text-primary",
      bar: totals.questions === 0 ? 0 : (totals.contained / totals.questions) * 100,
    },
    {
      label: "Waiting for staff",
      value: String(waiting),
      detail: waiting === 1 ? "1 chat is still open" : `${waiting} chats are still open`,
      icon: Timer,
      tone: "bg-rose-100 text-rose-700",
    },
    {
      label: "Helpful rate",
      value: percent(totals.helpful, marks),
      detail: `${totals.helpful} helpful · ${totals.unhelpful} not helpful`,
      icon: ThumbsUp,
      tone: "bg-emerald-100 text-emerald-700",
      bar: marks === 0 ? 0 : (totals.helpful / marks) * 100,
    },
    {
      label: "Trained answers",
      value: String(trained),
      detail: `${knowledge.length} items in knowledge · ${memories.length} ${memories.length === 1 ? "thing" : "things"} remembered`,
      icon: BookOpen,
      tone: "bg-violet-100 text-violet-700",
    },
  ]

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4">
      <section className="rounded-2xl bg-card p-5 ring-1 ring-foreground/10">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-lg font-medium">Questions asked</h2>
          <p className="text-xs text-muted-foreground">{totals.questions} in total</p>
        </div>
        {linePoints.length === 0 ? (
          <p className="mt-6 text-sm text-muted-foreground">No questions yet.</p>
        ) : (
          <>
            <LineChart points={linePoints} />
            <div className="mt-1 flex justify-between text-[11px] text-muted-foreground">
              <span>{linePoints[0].label}</span>
              {linePoints.length > 2 && (
                <span>{linePoints[Math.floor(linePoints.length / 2)].label}</span>
              )}
              {linePoints.length > 1 && <span>{linePoints[linePoints.length - 1].label}</span>}
            </div>
          </>
        )}
      </section>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => (
          <article key={card.label} className="rounded-xl bg-card p-4 ring-1 ring-foreground/10">
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs text-muted-foreground">{card.label}</p>
              {card.bar !== undefined ? (
                <Ring value={card.bar} />
              ) : (
                <span className={`flex size-8 shrink-0 items-center justify-center rounded-lg ${card.tone}`}>
                  <card.icon className="size-4" />
                </span>
              )}
            </div>
            <p className="mt-3 text-3xl font-medium tracking-tight">{card.value}</p>
            <p className="mt-2 text-xs text-muted-foreground">{card.detail}</p>
          </article>
        ))}
      </div>
    </div>
  )
}
